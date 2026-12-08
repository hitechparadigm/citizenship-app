// Stripe refund/dispute and PayPal refund/reversal webhooks must end the exact Premium grant they name, once, with
// the reason recorded — and never touch a different entitlement (a trial, an admin grant, or someone else's payment).
// Route-level: real handlers, an in-memory table (helpers/fake-db.ts), a mocked Secrets Manager and a mocked fetch
// for the PayPal calls (OAuth token, webhook-signature verification, capture status).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import { rows } from "./helpers/fake-db";
import { paypalWebhook, stripeWebhook } from "../src/routes/payments";
import { getEntitlement, startTrial } from "../src/lib/entitlements";

const STRIPE_SECRET = "whsec_" + "t".repeat(32); // test-only value
const SUB = "aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa";

(SecretsManagerClient.prototype as any).send = async () => ({
  SecretString: JSON.stringify({
    STRIPE_WEBHOOK_SECRET: STRIPE_SECRET,
    PAYPAL_CLIENT_ID: "client_test", PAYPAL_SECRET: "secret_test", PAYPAL_ENV: "live", PAYPAL_WEBHOOK_ID: "WH-TEST-ID",
  }),
});

let captureStatus = "REFUNDED";
let verifyStatus = "SUCCESS";
globalThis.fetch = (async (url: any) => {
  const u = String(url);
  if (u.endsWith("/v1/oauth2/token")) return { ok: true, json: async () => ({ access_token: "tok" }) } as any;
  if (u.endsWith("/v1/notifications/verify-webhook-signature")) return { ok: true, json: async () => ({ verification_status: verifyStatus }) } as any;
  if (/\/v2\/payments\/captures\//.test(u)) return { ok: true, json: async () => ({ status: captureStatus }) } as any;
  throw new Error("unexpected fetch " + u);
}) as any;

const sign = (payload: string, key: string, t: number) => `t=${t},v1=${createHmac("sha256", key).update(`${t}.${payload}`).digest("hex")}`;
const stripeEvent = (payload: object, secret = STRIPE_SECRET) => {
  const b = JSON.stringify(payload);
  const t = Math.floor(Date.now() / 1000);
  return { headers: { "stripe-signature": sign(b, secret, t) }, body: b } as any;
};
const checkoutCompleted = (sub: string, paymentIntent: string) => ({
  id: "evt_cs", type: "checkout.session.completed", livemode: true,
  data: { object: { id: "cs_test", payment_status: "paid", payment_intent: paymentIntent, amount_total: 1499, currency: "cad", client_reference_id: sub, customer_details: { email: "a@b.com" }, metadata: { sub } } },
});
const chargeRefunded = (paymentIntent: string, refunded = true) => ({
  id: "evt_refund", type: "charge.refunded", livemode: true,
  data: { object: { id: "ch_test", refunded, payment_intent: paymentIntent } },
});
const disputeCreated = (paymentIntent: string) => ({
  id: "evt_dispute", type: "charge.dispute.created", livemode: true,
  data: { object: { id: "dp_test", payment_intent: paymentIntent } },
});

const PAYPAL_HEADERS = {
  "paypal-transmission-id": "txn-1", "paypal-transmission-time": "2026-01-01T00:00:00Z",
  "paypal-cert-url": "https://api.paypal.com/cert", "paypal-auth-algo": "SHA256withRSA", "paypal-transmission-sig": "sig",
};
const paypalEvent = (payload: object, headers: Record<string, string> = PAYPAL_HEADERS) => ({ headers, body: JSON.stringify(payload) } as any);
const refundedEvent = (captureId: string) => ({ event_type: "PAYMENT.CAPTURE.REFUNDED", resource: { id: "RF1", links: [{ rel: "up", href: `https://api.paypal.com/v2/payments/captures/${captureId}` }] } });
const reversedEvent = (captureId: string) => ({ event_type: "PAYMENT.CAPTURE.REVERSED", resource: { id: captureId } });

beforeEach(() => { rows.clear(); captureStatus = "REFUNDED"; verifyStatus = "SUCCESS"; });

test("AC1: a signed charge.refunded ends the matching Stripe grant, with the reason recorded", async () => {
  await stripeWebhook(stripeEvent(checkoutCompleted(SUB, "pi_1")));
  assert.equal((await getEntitlement(SUB)).active, true);
  const r: any = await stripeWebhook(stripeEvent(chargeRefunded("pi_1")));
  assert.equal(r.statusCode, 200);
  assert.equal((await getEntitlement(SUB)).active, false);
  assert.equal(rows.get(`USER#${SUB}|ENT#premium`)?.revokeReason, "stripe:refund");
});

test("AC2: a signed charge.dispute.created ends the matching Stripe grant", async () => {
  await stripeWebhook(stripeEvent(checkoutCompleted(SUB, "pi_2")));
  await stripeWebhook(stripeEvent(disputeCreated("pi_2")));
  assert.equal((await getEntitlement(SUB)).active, false);
  assert.equal(rows.get(`USER#${SUB}|ENT#premium`)?.revokeReason, "stripe:dispute");
});

test("AC3: a refund for a different payment leaves a trial or admin grant unchanged", async () => {
  const OTHER = "bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb";
  await startTrial(OTHER, 7);
  const r: any = await stripeWebhook(stripeEvent(chargeRefunded("pi_unrelated")));
  assert.equal(r.statusCode, 200);
  const e = await getEntitlement(OTHER);
  assert.equal(e.active, true);
  assert.equal(e.trial, true, "still a trial, not touched by an unrelated refund");
});

test("AC4: the same refund delivered twice revokes once; the second delivery changes nothing", async () => {
  await stripeWebhook(stripeEvent(checkoutCompleted(SUB, "pi_3")));
  await stripeWebhook(stripeEvent(chargeRefunded("pi_3")));
  const after1 = { ...rows.get(`USER#${SUB}|ENT#premium`) };
  await stripeWebhook(stripeEvent(chargeRefunded("pi_3")));
  assert.deepEqual(rows.get(`USER#${SUB}|ENT#premium`), after1);
});

test("AC5: a PayPal refund of a fully refunded capture, and a reversal, both end the matching entitlement", async () => {
  rows.set(`USER#${SUB}|ENT#premium`, { pk: `USER#${SUB}`, sk: "ENT#premium", active: true, source: "paypal", ref: "CAP1", grantedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 86_400_000).toISOString() });
  rows.set("PAYREF|paypal#CAP1", { pk: "PAYREF", sk: "paypal#CAP1", sub: SUB });
  const r: any = await paypalWebhook(paypalEvent(refundedEvent("CAP1")));
  assert.equal(r.statusCode, 200);
  assert.equal((await getEntitlement(SUB)).active, false);
  assert.equal(rows.get(`USER#${SUB}|ENT#premium`)?.revokeReason, "paypal:refund");

  const SUB2 = "cccccccc-3333-4ccc-8ccc-cccccccccccc";
  rows.set(`USER#${SUB2}|ENT#premium`, { pk: `USER#${SUB2}`, sk: "ENT#premium", active: true, source: "paypal", ref: "CAP2", grantedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 86_400_000).toISOString() });
  rows.set("PAYREF|paypal#CAP2", { pk: "PAYREF", sk: "paypal#CAP2", sub: SUB2 });
  await paypalWebhook(paypalEvent(reversedEvent("CAP2")));
  assert.equal((await getEntitlement(SUB2)).active, false);
  assert.equal(rows.get(`USER#${SUB2}|ENT#premium`)?.revokeReason, "paypal:reversed");
});

test("a partial PayPal refund leaves Premium active (out of scope)", async () => {
  rows.set(`USER#${SUB}|ENT#premium`, { pk: `USER#${SUB}`, sk: "ENT#premium", active: true, source: "paypal", ref: "CAP3", grantedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 86_400_000).toISOString() });
  rows.set("PAYREF|paypal#CAP3", { pk: "PAYREF", sk: "paypal#CAP3", sub: SUB });
  captureStatus = "PARTIALLY_REFUNDED";
  await paypalWebhook(paypalEvent(refundedEvent("CAP3")));
  assert.equal((await getEntitlement(SUB)).active, true);
});

test("AC6: an invalid signature is rejected with 400 and nothing changes, for Stripe and for PayPal", async () => {
  await stripeWebhook(stripeEvent(checkoutCompleted(SUB, "pi_6")));
  const before = { ...rows.get(`USER#${SUB}|ENT#premium`) };
  await assert.rejects(stripeWebhook(stripeEvent(chargeRefunded("pi_6"), "whsec_" + "x".repeat(32))), (e: any) => e.status === 400);
  assert.deepEqual(rows.get(`USER#${SUB}|ENT#premium`), before);

  rows.set(`USER#${SUB}|ENT#premium`, { pk: `USER#${SUB}`, sk: "ENT#premium", active: true, source: "paypal", ref: "CAP4", grantedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 86_400_000).toISOString() });
  rows.set("PAYREF|paypal#CAP4", { pk: "PAYREF", sk: "paypal#CAP4", sub: SUB });
  const beforePaypal = { ...rows.get(`USER#${SUB}|ENT#premium`) };
  verifyStatus = "FAILURE";
  await assert.rejects(paypalWebhook(paypalEvent(refundedEvent("CAP4"))), (e: any) => e.status === 400);
  assert.deepEqual(rows.get(`USER#${SUB}|ENT#premium`), beforePaypal);
});
