// Premium grants, trials and pricing saves: the functions that write money-related records.
// Uses the in-memory table (helpers/fake-db.ts). Each test fails if the behaviour it checks is removed.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { rows } from "./helpers/fake-db";
import { PREMIUM_DAYS, getEntitlement, grantPremium, revokePremiumForPayment, startTrial, trialUsed } from "../src/lib/entitlements";
import { getPricing, savePricing } from "../src/lib/pricing";

const DAY = 86_400_000;
const SUB = "33333333-3333-4333-8333-333333333333";
const near = (iso: string | null | undefined, ms: number, slackMs = 60_000) => {
  assert.ok(iso, "has a date");
  assert.ok(Math.abs(new Date(iso!).getTime() - ms) < slackMs, `${iso} is not within ${slackMs} ms of ${new Date(ms).toISOString()}`);
};
beforeEach(() => { rows.clear(); });

test("a paid grant while Premium is active extends from the current end date", async () => {
  const end = Date.now() + 10 * DAY;
  rows.set(`USER#${SUB}|ENT#premium`, { pk: `USER#${SUB}`, sk: "ENT#premium", active: true, source: "stripe", ref: "old", grantedAt: new Date().toISOString(), expiresAt: new Date(end).toISOString() });
  const r = await grantPremium(SUB, "stripe", "pay_extend", { amount: "14.99", currency: "CAD" });
  assert.equal(r.fresh, true);
  near(r.expiresAt, end + PREMIUM_DAYS * DAY);
  near((await getEntitlement(SUB)).expiresAt, end + PREMIUM_DAYS * DAY);
});

test("a purchase during a trial starts the 12 months now; the trial days are not added", async () => {
  await startTrial(SUB, 7);
  const r = await grantPremium(SUB, "stripe", "pay_after_trial", { amount: "14.99", currency: "CAD" });
  near(r.expiresAt, Date.now() + PREMIUM_DAYS * DAY);
  const e = await getEntitlement(SUB);
  assert.equal(e.trial, false, "the entitlement is now paid, not a trial");
  assert.equal(e.active, true);
});

test("the same payment reference is granted once, however often it is delivered", async () => {
  const first = await grantPremium(SUB, "stripe", "pay_once", { amount: "14.99", currency: "CAD" });
  const again = await grantPremium(SUB, "stripe", "pay_once", { amount: "14.99", currency: "CAD" });
  const parallel = await Promise.all([1, 2, 3].map(() => grantPremium(SUB, "stripe", "pay_once")));
  assert.equal(first.fresh, true);
  assert.equal(again.fresh, false);
  assert.ok(parallel.every((p) => p.fresh === false));
  assert.equal((await getEntitlement(SUB)).expiresAt, first.expiresAt, "no extra 12 months");
  const purchases = [...rows.values()].filter((r) => r.pk === "PURCHASES");
  assert.equal(purchases.length, 1, "one purchase record");
});

test("a failed grant releases the payment reference so the retry can succeed", async () => {
  const { ddb } = await import("../src/lib/db");
  const send = (ddb as any).send;
  let fail = true;
  (ddb as any).send = async (cmd: any) => {
    if (fail && cmd.constructor.name === "PutCommand" && cmd.input.Item?.sk === "ENT#premium") throw new Error("boom");
    return send(cmd);
  };
  try {
    await assert.rejects(grantPremium(SUB, "stripe", "pay_retry"), /boom/);
    assert.equal(rows.has("PAYREF|stripe#pay_retry"), false, "claim removed");
    fail = false;
    assert.equal((await grantPremium(SUB, "stripe", "pay_retry")).fresh, true);
  } finally { (ddb as any).send = send; }
});

test("a second trial for the same canonical email is refused", async () => {
  await startTrial(SUB, 7, "Jo.Smith+tnp@Gmail.com");
  const other = "44444444-4444-4444-8444-444444444444";
  assert.equal(await trialUsed(other, "josmith@googlemail.com"), true, "alias of the same inbox");
  assert.equal(await trialUsed(other, "JO.SMITH@gmail.com"), true, "dots and case");
  assert.equal(await trialUsed(other, "someone.else@gmail.com"), false, "a different inbox is allowed");
  assert.equal(await trialUsed(SUB), true, "the same account cannot start a second trial");
});

test("a refund ends the exact grant it names, with the reason recorded", async () => {
  await grantPremium(SUB, "stripe", "pi_refunded", { amount: "14.99", currency: "CAD" });
  await revokePremiumForPayment("stripe", "pi_refunded", "stripe:refund");
  const e = await getEntitlement(SUB);
  assert.equal(e.active, false);
  assert.equal(rows.get(`USER#${SUB}|ENT#premium`)?.revokeReason, "stripe:refund");
});

test("a refund for a payment that was since replaced by a trial or an admin grant changes nothing", async () => {
  await grantPremium(SUB, "stripe", "pi_old", { amount: "14.99", currency: "CAD" });
  await grantPremium(SUB, "admin", "code-FREE-" + SUB); // supersedes the stripe grant
  await revokePremiumForPayment("stripe", "pi_old", "stripe:refund");
  const e = await getEntitlement(SUB);
  assert.equal(e.active, true, "the admin grant that replaced it is untouched");

  const OTHER = "55555555-5555-4555-8555-555555555555";
  await startTrial(OTHER, 7);
  await revokePremiumForPayment("stripe", "pi_unrelated", "stripe:refund"); // no such payment reference exists
  assert.equal((await getEntitlement(OTHER)).active, true, "an unrelated trial is unaffected");
});

test("the same refund delivered twice revokes once and writes nothing more the second time", async () => {
  await grantPremium(SUB, "stripe", "pi_twice", { amount: "14.99", currency: "CAD" });
  await revokePremiumForPayment("stripe", "pi_twice", "stripe:refund");
  const after1 = { ...rows.get(`USER#${SUB}|ENT#premium`) };
  await revokePremiumForPayment("stripe", "pi_twice", "stripe:refund");
  assert.deepEqual(rows.get(`USER#${SUB}|ENT#premium`), after1, "the second delivery changes nothing");
});

test("an invalid pricing save is rejected and the stored pricing is left unchanged", async () => {
  await savePricing({ currency: "CAD", basePrice: 14.99, coupons: [], trialDays: 7 } as any);
  const before = JSON.stringify(rows.get("CONFIG|pricing"));
  const bad: Record<string, unknown>[] = [
    { basePrice: 0 }, { basePrice: 5000 }, { basePrice: "14.99" }, { currency: "dollars" },
    { trialDays: 31 }, { trialDays: -1 }, { trialDays: 1.5 },
    { sale: { active: true, percentOff: 100 } }, { freeMistakes: 21 },
    { quizCode: "NOPE" }, { coupons: [{ code: "ab", percentOff: 10, active: true }] },
  ];
  for (const patch of bad) {
    await assert.rejects(savePricing({ currency: "CAD", basePrice: 14.99, coupons: [], ...patch } as any), Error, JSON.stringify(patch));
  }
  assert.equal(JSON.stringify(rows.get("CONFIG|pricing")), before, "nothing was written");
  assert.equal((await getPricing(true)).basePrice, 14.99);
});
