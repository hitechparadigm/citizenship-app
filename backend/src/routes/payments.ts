// Web payments (Stripe Checkout + PayPal Orders v2) and the RevenueCat webhook for
// Apple/Google in-app purchases. No SDKs: plain fetch keeps the Lambda tiny.
import { createHmac, timingSafeEqual } from "node:crypto";
import { blocksPurchase, grantPremium, revokePremium } from "../lib/entitlements";
import { coachAvailable } from "../lib/llm";
import { computeOffer, getPricing, recordCouponUse } from "../lib/pricing";
import { get, put } from "../lib/db";
import { Event, HttpError, body, claims, json, rawBody, userId } from "../lib/http";
import { secrets } from "../lib/secrets";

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
    return { card: real(s.STRIPE_SECRET_KEY) && /^(sk|rk)_(test|live)_/.test(s.STRIPE_SECRET_KEY!) && real(s.STRIPE_WEBHOOK_SECRET),
             paypal: real(s.PAYPAL_CLIENT_ID) && real(s.PAYPAL_SECRET) };
  } catch { return { card: false, paypal: false }; }
}

/** 100%-off codes: grant immediately without a payment page. */
async function grantIfFree(sub: string, offer: ReturnType<typeof computeOffer>, email?: string) {
  if (offer.price > 0) return null;
  await grantPremium(sub, "admin", `code-${offer.code}-${Date.now()}`, { amount: "0.00", currency: offer.currency, email });
  await recordCouponUse(offer.code);
  return json(200, { granted: true });
}

// ───────────────────────── Stripe ─────────────────────────
export async function stripeCheckout(ev: Event) {
  const sub = userId(ev);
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
  if (!r.ok) throw new HttpError(502, data?.error?.message ?? "Stripe error");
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
  if (!verifyStripeSignature(payload, sig, s.STRIPE_WEBHOOK_SECRET)) throw new HttpError(400, "Bad signature");
  const event = JSON.parse(payload);
  const obj = event.data?.object ?? {};
  if (event.type === "checkout.session.completed" && obj.payment_status === "paid") {
    const sub = obj.client_reference_id || obj.metadata?.sub;
    if (sub) {
      const g = await grantPremium(sub, "stripe", obj.id, {
        amount: (obj.amount_total / 100).toFixed(2), currency: String(obj.currency).toUpperCase(), email: obj.customer_details?.email,
      });
      if (g.fresh) await recordCouponUse(obj.metadata?.code || null);
    }
  }
  if (event.type === "charge.refunded" && obj.refunded && obj.metadata?.sub) {
    await revokePremium(obj.metadata.sub, "stripe:refund");
  }
  return json(200, { received: true });
}

// ───────────────────────── PayPal ─────────────────────────
async function paypal() {
  const s = await secrets();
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
  if (!r.ok) throw new HttpError(502, order?.message ?? "PayPal error");
  const approve = order.links?.find((l: any) => l.rel === "payer-action" || l.rel === "approve")?.href;
  // Remember what this order must be paid for (checked at capture), expires with the order.
  await put({ pk: "PPORDER", sk: order.id, sub, amount, currency: offer.currency, code: offer.code, createdAt: new Date().toISOString() });
  return json(200, { id: order.id, url: approve });
}

export async function paypalCapture(ev: Event) {
  const sub = userId(ev);
  const { orderId } = body<{ orderId: string }>(ev);
  if (!orderId || !/^[A-Z0-9]+$/.test(orderId)) throw new HttpError(400, "orderId required");
  const { base, headers } = await paypal();
  const r = await fetch(`${base}/v2/checkout/orders/${orderId}/capture`, { method: "POST", headers });
  const data: any = await r.json();
  // Already captured → fetch order to confirm
  const order: any = r.ok ? data : await (await fetch(`${base}/v2/checkout/orders/${orderId}`, { headers })).json();
  const unit = order.purchase_units?.[0];
  const capture = unit?.payments?.captures?.[0];
  const expected = await get<{ sub: string; amount: string; currency: string; code?: string }>("PPORDER", orderId);
  const okAmount = !!expected && capture?.amount?.value === expected.amount && capture?.amount?.currency_code === expected.currency;
  if (order.status !== "COMPLETED" || unit?.custom_id !== sub || expected?.sub !== sub || !okAmount) throw new HttpError(402, "Payment not completed");
  const g = await grantPremium(sub, "paypal", capture.id, { amount: expected.amount, currency: expected.currency, email: order.payer?.email_address });
  if (g.fresh) await recordCouponUse(expected.code); // a page refresh re-captures the same payment: counted once
  return json(200, { premium: true });
}

// ───────────────────────── RevenueCat (Apple / Google IAP) ─────────────────────────
// Configure the RevenueCat webhook with an Authorization header value = REVENUECAT_WEBHOOK_AUTH.
// The app calls Purchases.logIn(cognitoSub) so app_user_id === Cognito sub.
export async function revenuecatWebhook(ev: Event) {
  const s = await secrets();
  const want = s.REVENUECAT_WEBHOOK_AUTH ?? "", got = ev.headers.authorization ?? "";
  if (!real(want) || want.length < 24 || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) throw new HttpError(401, "Unauthorized");
  const { event } = body<any>(ev);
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
