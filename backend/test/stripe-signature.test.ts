// A Stripe webhook grants Premium, so only correctly signed, fresh events may pass.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyStripeSignature } from "../src/routes/payments";

const secret = "whsec_" + "t".repeat(32); // test-only value
const payload = JSON.stringify({ id: "evt_test", type: "checkout.session.completed" });
const sign = (body: string, key: string, t: number) => `t=${t},v1=${createHmac("sha256", key).update(`${t}.${body}`).digest("hex")}`;
const now = Date.now();
const t = Math.floor(now / 1000);

test("a correctly signed, fresh event verifies", () => {
  assert.equal(verifyStripeSignature(payload, sign(payload, secret, t), secret, now), true);
});

test("any one of several v1 signatures may match (Stripe sends more during secret rotation)", () => {
  const header = `${sign(payload, secret, t)},v1=${"0".repeat(64)}`;
  assert.equal(verifyStripeSignature(payload, header, secret, now), true);
});

test("wrong secret, changed body or missing signature is rejected", () => {
  assert.equal(verifyStripeSignature(payload, sign(payload, "whsec_" + "x".repeat(32), t), secret, now), false);
  assert.equal(verifyStripeSignature(payload + " ", sign(payload, secret, t), secret, now), false);
  assert.equal(verifyStripeSignature(payload, `t=${t}`, secret, now), false);
  assert.equal(verifyStripeSignature(payload, "", secret, now), false);
});

test("events older or newer than 5 minutes are rejected (replay protection)", () => {
  assert.equal(verifyStripeSignature(payload, sign(payload, secret, t - 301), secret, now), false);
  assert.equal(verifyStripeSignature(payload, sign(payload, secret, t + 301), secret, now), false);
  assert.equal(verifyStripeSignature(payload, sign(payload, secret, t - 299), secret, now), true);
});

test("the deploy-time placeholder secret, or no secret, never verifies (forged events on a fresh deploy)", () => {
  for (const placeholder of ["whsec_replace_me", "", undefined, "not-a-webhook-secret"]) {
    const key = placeholder || "whsec_replace_me";
    assert.equal(verifyStripeSignature(payload, sign(payload, key, t), placeholder, now), false, String(placeholder));
  }
});
