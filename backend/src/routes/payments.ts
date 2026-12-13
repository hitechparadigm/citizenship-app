// Web payments (Stripe Checkout + PayPal Orders v2) and the RevenueCat webhook for
// Apple/Google in-app purchases. No SDKs: plain fetch keeps the Lambda tiny.
import { createHmac, timingSafeEqual } from "node:crypto";
import { blocksPurchase, grantPremium, revokePremium, revokePremiumForPayment } from "../lib/entitlements";
import { coachAvailable } from "../lib/llm";
import { computeOffer, getPricing, recordCouponUse, redeemCoupon, releaseCoupon } from "../lib/pricing";
import { expiresIn, get, put } from "../lib/db";
import { assertActive } from "../lib/account";
import { Event, HttpError, body, claims, json, rawBody, userId } from "../lib/http";
import { secrets } from "../lib/secrets";
import { acceptRevenueCatEvent, acceptStripeEvent, paypalEnvMatches, stripeKeyMatchesEnv } from "../lib/environment";

const APP_URL = process.env.APP_URL!;           // e.g. https://app.example.com
const PRODUCT = { en: "True North Pass — Premium (12 months)", fr: "True North Pass — Premium (12 mois)" };

/** Public: current price, live sale and (optionally) a discount code check. */
export async function pricing(ev: Event) {
  const code = ev.queryStringParameters?.code;
  return { ...json(200, { ...computeOffer(await getPricing(), code), methods: await payMethods(), coach: await coachAvailable() }), headers: { "content-type": "application/json", "cache-control": code ? "no-store" : "public, max-age=60" } };
}

/** Which web checkouts are set up. Placeholder keys count as "not set up", so the app hides that button. */
export const real = (v?: string) => !!v && !/replace|xxx|change/i.test(v);
async function payMethods() {
  try {
    const s = await secrets();
    // Card payments only with a key of the right kind for this environment: live in prod, test in dev. A test key in prod
    // must never offer a checkout that grants real Premium.
    return { card: real(s.STRIPE_SECRET_KEY) && stripeKeyMatchesEnv(s.STRIPE_SECRET_KEY) && real(s.STRIPE_WEBHOOK_SECRET),
             paypal: real(s.PAYPAL_CLIENT_ID) && real(s.PAYPAL_SECRET) && paypalEnvMatches(s.PAYPAL_ENV) };
  } catch { return { card: false, paypal: false }; }
}

/** 100%-off codes: grant immediately without a payment page. The use is taken first (atomically, up to the code's maxUses), so
 *  parallel requests can't all pass the check; it is given back if the grant doesn't happen. */
async function grantIfFree(sub: string, offer: ReturnType<typeof computeOffer>, email?: string) {
  if (offer.price > 0) return null;
  const code = offer.code;
  // Free access is decided on the stored pricing, not this instance's 30-second cache: an admin who lowers a limit or
  // switches a free code off on another instance must stop it at once. Free grants are rare, so the extra read is cheap.
  const current = code ? await getPricing(true) : null;
  if (code && current && computeOffer(current, code).price > 0) throw new HttpError(409, "This code is no longer valid");
  const limit = code ? current?.coupons.find((c) => c.code === code)?.maxUses : null;
  if (code && !(await redeemCoupon(code, limit))) throw new HttpError(409, "This code has been fully used");
  try {
    // One redemption per account and code: the reference is fixed, so repeating the request grants nothing more.
    const g = await grantPremium(sub, "admin", `code-${code}-${sub}`, { amount: "0.00", currency: offer.currency, email });
    if (!g.fresh && code) await releaseCoupon(code);
  } catch (e) {
    if (code) await releaseCoupon(code);
    throw e;
  }
  return json(200, { granted: true });
}
// ───────────────────────── Stripe ─────────────────────────
export async function stripeCheckout(ev: Event) {
  const sub = userId(ev);
  await assertActive(sub);
  if (await blocksPurchase(sub)) throw new HttpError(409, "Already premium");
  const { lang, code } = body<{ lang?: string; code?: string }>(ev);
  const offer = computeOffer(await getPricing(), code);
  const free = await grantIfFree(sub, offer, claims(ev)?.email);
  if (free) return free;
  const s = await secrets();
  const form = new URLSearchParams({
    mode: "payment",
    "line_items[0][price_data][currency]": offer.currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(Math.round(offer.price * 100)),
    "line_items[0][price_data][product_data][name]": lang === "fr" ? PRODUCT.fr : PRODUCT.en,
    "line_items[0][quantity]": "1",
    client_reference_id: sub,
    "metadata[sub]": sub,
    "metadata[code]": offer.code ?? "",
    "payment_intent_data[metadata][sub]": sub,
    success_url: `${APP_URL}/purchase/success?provider=stripe&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${APP_URL}/premium?cancelled=1`,
  });
  const email = claims(ev)?.email;
  if (email) form.set("customer_email", String(email));
  form.set("locale", lang === "fr" ? "fr-CA" : "en");
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${s.STRIPE_SECRET_KEY}`, "content-type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const data: any = await r.json();
  if (!r.ok) { console.error("stripe checkout failed", r.status, data?.error?.type, data?.error?.code); throw new HttpError(502, "Payment error"); } // details stay in the log, not in the response
  return json(200, { url: data.url });
}

/** Stripe webhook signature (v1, HMAC-SHA256 over "t.payload"), 5-minute tolerance, constant-time compare.
 *  A missing or placeholder secret never verifies, so a fresh deploy can't be fed forged events. */
export function verifyStripeSignature(payload: string, header: string, secret: string | undefined, now = Date.now()) {
  if (!real(secret) || !/^whsec_/.test(secret!)) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = parts.t;
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !sigs.length) return false;
  if (!t || Math.abs(now / 1000 - Number(t)) > 300) return false; // 5 min tolerance
  const expected = createHmac("sha256", secret!).update(`${t}.${payload}`).digest("hex");
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

export async function stripeWebhook(ev: Event) {
  const s = await secrets();
  const payload = rawBody(ev);
  const sig = ev.headers["stripe-signature"] ?? "";
  if (!verifyStripeSignature(payload, sig, s.STRIPE_WEBHOOK_SECRET)) {
    console.error("WEBHOOK_BAD_SIG", "stripe"); // the WebhookBadSignature alarm counts this line (infra/lib/stack.ts); never log the signature, payload or headers
    throw new HttpError(400, "Bad signature");
  }
  const event = JSON.parse(payload);
  // Prod accepts live-mode events only (and dev test-mode only): a payment with a test card can never grant Premium in prod.
  if (!acceptStripeEvent(event)) return json(200, { received: true, ignored: "wrong mode for this environment" });
  const obj = event.data?.object ?? {};
  if (event.type === "checkout.session.completed" && obj.payment_status === "paid") {
    const sub = obj.client_reference_id || obj.metadata?.sub;
    // Keyed by the PaymentIntent id, not the Checkout Session id: a refund or dispute event carries the same
    // PaymentIntent id, so it can be matched back to the exact payment it undoes (see revokePremiumForPayment).
    if (sub && obj.payment_intent) {
      const g = await grantPremium(sub, "stripe", obj.payment_intent, {
        amount: (obj.amount_total / 100).toFixed(2), currency: String(obj.currency).toUpperCase(), email: obj.customer_details?.email,
      });
      if (g.fresh) await recordCouponUse(obj.metadata?.code || null);
    }
  }
  // obj.refunded is true only once the charge is refunded in full: a partial refund leaves Premium active (out of
  // scope for this handler; it needs a product decision first).
  if (event.type === "charge.refunded" && obj.refunded && obj.payment_intent) {
    await revokePremiumForPayment("stripe", obj.payment_intent, "stripe:refund");
  }
  if (event.type === "charge.dispute.created" && obj.payment_intent) {
    await revokePremiumForPayment("stripe", obj.payment_intent, "stripe:dispute");
  }
  return json(200, { received: true });
}

// ───────────────────────── PayPal ─────────────────────────
async function paypal() {
  const s = await secrets();
  // Live credentials only in prod, sandbox only elsewhere: a sandbox "payment" must never grant real Premium.
  if (!real(s.PAYPAL_CLIENT_ID) || !real(s.PAYPAL_SECRET) || !paypalEnvMatches(s.PAYPAL_ENV)) throw new HttpError(503, "PayPal is not available");
  const base = s.PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  const r = await fetch(`${base}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${s.PAYPAL_CLIENT_ID}:${s.PAYPAL_SECRET}`).toString("base64"),
      "content-type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const tok: any = await r.json();
  if (!r.ok) throw new HttpError(502, "PayPal auth failed");
  return { base, headers: { Authorization: `Bearer ${tok.access_token}`, "content-type": "application/json" } };
}

export async function paypalCreate(ev: Event) {
  const sub = userId(ev);
  await assertActive(sub);
  if (await blocksPurchase(sub)) throw new HttpError(409, "Already premium");
  const { lang, code } = body<{ lang?: string; code?: string }>(ev);
  const offer = computeOffer(await getPricing(), code);
  const free = await grantIfFree(sub, offer, claims(ev)?.email);
  if (free) return free;
  const amount = offer.price.toFixed(2);
  const { base, headers } = await paypal();
  const r = await fetch(`${base}/v2/checkout/orders`, {
    method: "POST", headers,
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{ custom_id: sub, description: lang === "fr" ? PRODUCT.fr : PRODUCT.en, amount: { currency_code: offer.currency, value: amount } }],
      payment_source: { paypal: { experience_context: {
        brand_name: "True North Pass", user_action: "PAY_NOW", shipping_preference: "NO_SHIPPING",
        locale: lang === "fr" ? "fr-CA" : "en-CA",
        return_url: `${APP_URL}/purchase/success?provider=paypal`, cancel_url: `${APP_URL}/premium?cancelled=1`,
      } } },
    }),
  });
  const order: any = await r.json();
  if (!r.ok) { console.error("paypal order failed", r.status, order?.name); throw new HttpError(502, "PayPal error"); }
  const approve = order.links?.find((l: any) => l.rel === "payer-action" || l.rel === "approve")?.href;
  // Remember what this order must be paid for (checked at capture), expires with the order.
  await put({ pk: "PPORDER", sk: order.id, sub, amount, currency: offer.currency, code: offer.code, createdAt: new Date().toISOString(), ttl: expiresIn(3 * 86_400) });
  return json(200, { id: order.id, url: approve });
}

export async function paypalCapture(ev: Event) {
  const sub = userId(ev);
  const { orderId } = body<{ orderId: string }>(ev);
  if (!orderId || !/^[A-Z0-9]+$/.test(orderId)) throw new HttpError(400, "orderId required");
  // Whose order is it? Check before asking PayPal to capture anything.
  const expected = await get<{ sub: string; amount: string; currency: string; code?: string }>("PPORDER", orderId);
  if (!expected || expected.sub !== sub) throw new HttpError(402, "Payment not completed");
  const { base, headers } = await paypal();
  const r = await fetch(`${base}/v2/checkout/orders/${orderId}/capture`, { method: "POST", headers });
  const data: any = await r.json();
  // Already captured → fetch order to confirm
  const order: any = r.ok ? data : await (await fetch(`${base}/v2/checkout/orders/${orderId}`, { headers })).json();
  const unit = order.purchase_units?.[0];
  const capture = unit?.payments?.captures?.[0];
  const okAmount = capture?.status === "COMPLETED" && capture?.amount?.value === expected.amount && capture?.amount?.currency_code === expected.currency;
  if (order.status !== "COMPLETED" || unit?.custom_id !== sub || expected?.sub !== sub || !okAmount) throw new HttpError(402, "Payment not completed");
  const g = await grantPremium(sub, "paypal", capture.id, { amount: expected.amount, currency: expected.currency, email: order.payer?.email_address });
  if (g.fresh) await recordCouponUse(expected.code); // a page refresh re-captures the same payment: counted once
  return json(200, { premium: true });
}

/** Asks PayPal to confirm the webhook delivery itself, the same "ask the provider, don't trust the payload" check as
 *  `paypalCapture`'s amount re-check. A missing or placeholder webhook id never verifies. */
async function verifyPaypalSignature(ev: Event, webhookId: string | undefined): Promise<boolean> {
  if (!real(webhookId)) return false;
  const h = ev.headers;
  const transmission_id = h["paypal-transmission-id"], transmission_time = h["paypal-transmission-time"];
  const cert_url = h["paypal-cert-url"], auth_algo = h["paypal-auth-algo"], transmission_sig = h["paypal-transmission-sig"];
  if (!transmission_id || !transmission_time || !cert_url || !auth_algo || !transmission_sig) return false;
  let webhook_event: unknown;
  try { webhook_event = JSON.parse(rawBody(ev)); } catch { return false; }
  const { base, headers } = await paypal();
  const r = await fetch(`${base}/v1/notifications/verify-webhook-signature`, {
    method: "POST", headers,
    body: JSON.stringify({ transmission_id, transmission_time, cert_url, auth_algo, transmission_sig, webhook_id: webhookId, webhook_event }),
  });
  if (!r.ok) return false;
  const data: any = await r.json();
  return data.verification_status === "SUCCESS";
}

/** A refund webhook fires for partial refunds too; only a capture that PayPal now reports fully `REFUNDED` ends
 *  Premium (a partial refund that leaves Premium active is out of scope and needs a product decision first). */
async function paypalRefundedInFull(captureId: string): Promise<boolean> {
  const { base, headers } = await paypal();
  const r = await fetch(`${base}/v2/payments/captures/${captureId}`, { headers });
  if (!r.ok) return false;
  const data: any = await r.json();
  return data.status === "REFUNDED";
}

/** Configure this webhook URL in the PayPal developer dashboard for PAYMENT.CAPTURE.REFUNDED and
 *  PAYMENT.CAPTURE.REVERSED (lost dispute), with PAYPAL_WEBHOOK_ID set to the webhook's id. */
export async function paypalWebhook(ev: Event) {
  const s = await secrets();
  if (!(await verifyPaypalSignature(ev, s.PAYPAL_WEBHOOK_ID))) {
    console.error("WEBHOOK_BAD_SIG", "paypal"); // the WebhookBadSignature alarm counts this line (infra/lib/stack.ts); never log the signature, payload or headers
    throw new HttpError(400, "Bad signature");
  }
  const event = JSON.parse(rawBody(ev));
  const resource = event.resource ?? {};
  if (event.event_type === "PAYMENT.CAPTURE.REFUNDED") {
    // The refund resource links "up" to the capture it refunded; that id is the payment reference grantPremium used.
    const captureId = resource.links?.find((l: any) => l.rel === "up")?.href?.match(/\/captures\/([A-Za-z0-9-]+)/)?.[1];
    if (captureId && (await paypalRefundedInFull(captureId))) await revokePremiumForPayment("paypal", captureId, "paypal:refund");
  } else if (event.event_type === "PAYMENT.CAPTURE.REVERSED" && resource.id) {
    // A reversal (lost dispute) is reported against the capture itself, already in full.
    await revokePremiumForPayment("paypal", resource.id, "paypal:reversed");
  }
  return json(200, { received: true });
}

// ───────────────────────── RevenueCat (Apple / Google IAP) ─────────────────────────
// Configure the RevenueCat webhook with an Authorization header value = REVENUECAT_WEBHOOK_AUTH.
// The app calls Purchases.logIn(cognitoSub) so app_user_id === Cognito sub.
export async function revenuecatWebhook(ev: Event) {
  const s = await secrets();
  const want = s.REVENUECAT_WEBHOOK_AUTH ?? "", got = ev.headers.authorization ?? "";
  if (!real(want) || want.length < 24 || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) {
    console.error("WEBHOOK_BAD_SIG", "revenuecat"); // the WebhookBadSignature alarm counts this line (infra/lib/stack.ts); never log the signature, payload or headers
    throw new HttpError(401, "Unauthorized");
  }
  const { event } = body<any>(ev);
  if (!acceptRevenueCatEvent(event ?? {})) return json(200, { ignored: "sandbox purchase" }); // test purchases never grant Premium in prod
  const sub: string | undefined = event?.app_user_id;
  if (!sub || sub.startsWith("$RCAnonymousID")) return json(200, { ignored: true });
  const source = event.store === "PLAY_STORE" ? "google" : "apple";
  if (["INITIAL_PURCHASE", "NON_RENEWING_PURCHASE", "RENEWAL", "UNCANCELLATION"].includes(event.type)) {
    await grantPremium(sub, source, event.transaction_id ?? event.id, { amount: String(event.price ?? ""), currency: event.currency });
  } else if (["EXPIRATION", "REFUND"].includes(event.type) || (event.type === "CANCELLATION" && event.cancel_reason === "CUSTOMER_SUPPORT")) {
    await revokePremium(sub, `${source}:${event.type}`);
  }
  return json(200, { ok: true });
}
