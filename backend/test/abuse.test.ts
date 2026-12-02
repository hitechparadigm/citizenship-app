// Ways to get Premium or run up costs without paying, and the checks that close them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalEmail } from "../src/lib/entitlements";
import { acceptRevenueCatEvent, acceptStripeEvent, paypalEnvMatches, stripeKeyMatchesEnv } from "../src/lib/environment";

test("one inbox, one free trial: Gmail dots, +tags and googlemail.com are the same address", () => {
  const same = ["jo.smith@gmail.com", "josmith@gmail.com", "Jo.Smith+tnp1@Gmail.com", "j.o.s.m.i.t.h+x@googlemail.com", "  JOSMITH@gmail.com "];
  assert.equal(new Set(same.map(canonicalEmail)).size, 1);
});

test("other providers: +tags are removed, dots are kept (they can matter), different people stay different", () => {
  assert.equal(canonicalEmail("a.b+promo@example.com"), "a.b@example.com");
  assert.notEqual(canonicalEmail("a.b@example.com"), canonicalEmail("ab@example.com"));
  assert.notEqual(canonicalEmail("jo@gmail.com"), canonicalEmail("jo@outlook.com"));
});

test("production accepts live Stripe payments only; dev accepts test payments only", () => {
  assert.equal(acceptStripeEvent({ livemode: true }, "prod"), true);
  assert.equal(acceptStripeEvent({ livemode: false }, "prod"), false); // a test card can't buy Premium in prod
  assert.equal(acceptStripeEvent({}, "prod"), false);
  assert.equal(acceptStripeEvent({ livemode: false }, "dev"), true);
  assert.equal(acceptStripeEvent({ livemode: true }, "dev"), false);
});

test("production ignores store sandbox purchases", () => {
  assert.equal(acceptRevenueCatEvent({ environment: "PRODUCTION" }, "prod"), true);
  assert.equal(acceptRevenueCatEvent({ environment: "SANDBOX" }, "prod"), false);
  assert.equal(acceptRevenueCatEvent({}, "prod"), false);
  assert.equal(acceptRevenueCatEvent({ environment: "SANDBOX" }, "dev"), true);
});

test("the card button is offered only with the right kind of key for the environment", () => {
  assert.equal(stripeKeyMatchesEnv("sk_test_abc", "prod"), false);
  assert.equal(stripeKeyMatchesEnv("rk_live_abc", "prod"), true);
  assert.equal(stripeKeyMatchesEnv("sk_test_abc", "dev"), true);
  assert.equal(stripeKeyMatchesEnv("sk_live_abc", "dev"), false);
  assert.equal(stripeKeyMatchesEnv(undefined, "prod"), false);
});

test("PayPal: live credentials only in prod, sandbox only elsewhere", () => {
  assert.equal(paypalEnvMatches("live", "prod"), true);
  assert.equal(paypalEnvMatches("sandbox", "prod"), false);
  assert.equal(paypalEnvMatches(undefined, "prod"), false);
  assert.equal(paypalEnvMatches("sandbox", "dev"), true);
  assert.equal(paypalEnvMatches("live", "dev"), false);
});
