// A forged or mis-signed call to any payment webhook must leave a filterable trace (WEBHOOK_BAD_SIG <provider>) so the
// WebhookBadSignature alarm (infra/lib/stack.ts) can see a sustained rate of failures, without ever logging the
// signature, payload or headers from the request. Refs #79.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import { paypalWebhook, revenuecatWebhook, stripeWebhook } from "../src/routes/payments";

const STRIPE_SECRET = "whsec_" + "t".repeat(32); // test-only value
const REVENUECAT_AUTH = "r".repeat(32); // test-only value

(SecretsManagerClient.prototype as any).send = async () => ({
  SecretString: JSON.stringify({
    STRIPE_WEBHOOK_SECRET: STRIPE_SECRET,
    PAYPAL_CLIENT_ID: "client_test", PAYPAL_SECRET: "secret_test", PAYPAL_ENV: "live", PAYPAL_WEBHOOK_ID: "WH-TEST-ID",
    REVENUECAT_WEBHOOK_AUTH: REVENUECAT_AUTH,
  }),
});

globalThis.fetch = (async (url: any) => {
  const u = String(url);
  if (u.endsWith("/v1/oauth2/token")) return { ok: true, json: async () => ({ access_token: "tok" }) } as any;
  if (u.endsWith("/v1/notifications/verify-webhook-signature")) return { ok: true, json: async () => ({ verification_status: "FAILURE" }) } as any;
  throw new Error("unexpected fetch " + u);
}) as any;

const PAYPAL_HEADERS = {
  "paypal-transmission-id": "txn-1", "paypal-transmission-time": "2026-01-01T00:00:00Z",
  "paypal-cert-url": "https://api.paypal.com/cert", "paypal-auth-algo": "SHA256withRSA", "paypal-transmission-sig": "sig",
};

let calls: unknown[][] = [];
const realError = console.error;
beforeEach(() => { calls = []; console.error = (...args: unknown[]) => { calls.push(args); }; });
afterEach(() => { console.error = realError; });

test("AC: a bad Stripe signature logs WEBHOOK_BAD_SIG stripe, with no signature or payload in the line", async () => {
  const payload = JSON.stringify({ id: "evt_1", type: "checkout.session.completed", data: { object: {} } });
  const ev = { headers: { "stripe-signature": "t=1,v1=not-a-real-signature" }, body: payload } as any;
  await assert.rejects(stripeWebhook(ev), (e: any) => e.status === 400);
  assert.ok(calls.some((c) => c[0] === "WEBHOOK_BAD_SIG" && c[1] === "stripe"), "expected a WEBHOOK_BAD_SIG stripe log line");
  for (const c of calls) for (const part of c) assert.ok(!String(part).includes(payload), "log line must never contain the request payload");
});

test("AC: a bad PayPal signature logs WEBHOOK_BAD_SIG paypal", async () => {
  const ev = { headers: PAYPAL_HEADERS, body: JSON.stringify({ event_type: "PAYMENT.CAPTURE.REFUNDED", resource: {} }) } as any;
  await assert.rejects(paypalWebhook(ev), (e: any) => e.status === 400);
  assert.ok(calls.some((c) => c[0] === "WEBHOOK_BAD_SIG" && c[1] === "paypal"), "expected a WEBHOOK_BAD_SIG paypal log line");
});

test("AC: a bad RevenueCat shared secret logs WEBHOOK_BAD_SIG revenuecat, with no secret value in the line", async () => {
  const ev = { headers: { authorization: "wrong-" + REVENUECAT_AUTH }, body: JSON.stringify({ event: { app_user_id: "u1", type: "INITIAL_PURCHASE" } }) } as any;
  await assert.rejects(revenuecatWebhook(ev), (e: any) => e.status === 401);
  assert.ok(calls.some((c) => c[0] === "WEBHOOK_BAD_SIG" && c[1] === "revenuecat"), "expected a WEBHOOK_BAD_SIG revenuecat log line");
  for (const c of calls) for (const part of c) assert.ok(!String(part).includes(REVENUECAT_AUTH), "log line must never contain the shared secret");
});
