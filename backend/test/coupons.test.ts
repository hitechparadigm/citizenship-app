// Discount-code use counts, with the real checkout route and an in-memory table (helpers/fake-db.ts).
// A code with maxUses must never be redeemed more often than that for free, and the count must not be lost or overwrite admin edits.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { rows } from "./helpers/fake-db";
import { computeOffer, getPricing, recordCouponUse, savePricing } from "../src/lib/pricing";
import { stripeCheckout } from "../src/routes/payments";

const learner = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
const event = (sub: string, code: string) => ({
  rawPath: "/pay/stripe/checkout", headers: { "x-device-id": `device-${sub}` },
  body: JSON.stringify({ code, lang: "en" }),
  requestContext: { http: { method: "POST" }, authorizer: { jwt: { claims: { sub, token_use: "access" } } } },
}) as any;
const checkout = async (sub: string, code: string) => { try { const r: any = await stripeCheckout(event(sub, code)); return r.statusCode as number; } catch (e: any) { return e.status as number; } };
const seed = async (coupons: any[]) => { await savePricing({ currency: "CAD", basePrice: 14.99, coupons } as any); await getPricing(true); };
const uses = async (code: string) => (await getPricing(true)).coupons.find((c) => c.code === code)?.uses ?? 0;

beforeEach(() => { rows.clear(); });

test("a free code with maxUses 3: exactly 3 of 12 parallel redemptions are granted", async () => {
  await seed([{ code: "FREE3", percentOff: 100, active: true, maxUses: 3 }]);
  const codes = await Promise.all(Array.from({ length: 12 }, (_, n) => checkout(learner(n + 1), "FREE3")));
  assert.equal(codes.filter((c) => c === 200).length, 3, JSON.stringify(codes));
  assert.equal(codes.filter((c) => c === 409).length, 9, JSON.stringify(codes));
  assert.equal(await uses("FREE3"), 3);
  const granted = [...rows.keys()].filter((k) => k.endsWith("|ENT#premium")).length;
  assert.equal(granted, 3, "only the three that were counted got Premium");
});

test("a free code without a limit is counted exactly", async () => {
  await seed([{ code: "OPEN", percentOff: 100, active: true }]);
  await Promise.all(Array.from({ length: 10 }, (_, n) => checkout(learner(n + 1), "OPEN")));
  assert.equal(await uses("OPEN"), 10);
});

test("the same account asking twice uses one redemption", async () => {
  await seed([{ code: "ONCE", percentOff: 100, active: true, maxUses: 5 }]);
  assert.equal(await checkout(learner(1), "ONCE"), 200);
  assert.equal(await checkout(learner(1), "ONCE"), 409, "already Premium");
  assert.equal(await uses("ONCE"), 1);
});

test("counting paid uses is exact under parallel payments and does not rewrite the pricing document", async () => {
  await seed([{ code: "QUIZ30", percentOff: 30, active: true }]);
  const before = { ...rows.get("CONFIG|pricing")! };
  await Promise.all(Array.from({ length: 25 }, () => recordCouponUse("QUIZ30")));
  assert.equal(await uses("QUIZ30"), 25);
  assert.deepEqual(rows.get("CONFIG|pricing"), before, "the pricing document is untouched by use counting");
});

test("an admin edit made while payments are being counted is not lost", async () => {
  await seed([{ code: "QUIZ30", percentOff: 30, active: true }]);
  await Promise.all([
    ...Array.from({ length: 10 }, () => recordCouponUse("QUIZ30")),
    savePricing({ currency: "CAD", basePrice: 12.99, coupons: [{ code: "QUIZ30", percentOff: 30, active: true }] } as any),
    ...Array.from({ length: 10 }, () => recordCouponUse("QUIZ30")),
  ]);
  assert.equal((await getPricing(true)).basePrice, 12.99);
  assert.equal(await uses("QUIZ30"), 20);
});

test("a used-up code is shown as invalid to the next customer", async () => {
  await seed([{ code: "TWO", percentOff: 50, active: true, maxUses: 2 }]);
  await recordCouponUse("TWO"); await recordCouponUse("TWO");
  const offer = computeOffer(await getPricing(true), "TWO");
  assert.equal(offer.codeStatus, "invalid");
  assert.equal(offer.price, 14.99);
});

test("counts survive saving the pricing again, and an unknown code is never counted", async () => {
  await seed([{ code: "KEEP", percentOff: 20, active: true }]);
  await recordCouponUse("KEEP");
  await savePricing({ currency: "CAD", basePrice: 14.99, coupons: [{ code: "KEEP", percentOff: 20, active: true, uses: 0 }] } as any);
  assert.equal(await uses("KEEP"), 1, "a stale `uses` sent by the admin form does not reset or change the count");
  await recordCouponUse("NOPE");
  assert.equal([...rows.keys()].some((k) => k.endsWith("|NOPE")), false);
});
// Another Lambda instance saves the pricing: this instance still holds the old copy in its 30-second cache.
const savedElsewhere = (coupons: any[]) => { const stored = rows.get("CONFIG|pricing")!; rows.set("CONFIG|pricing", { ...stored, coupons }); };
test("a free code whose limit was lowered on another server stops at the new limit at once", async () => {
  await seed([{ code: "LAUNCH", percentOff: 100, active: true, maxUses: 5 }]);
  savedElsewhere([{ code: "LAUNCH", percentOff: 100, active: true, maxUses: 1 }]);
  assert.equal(await checkout(learner(1), "LAUNCH"), 200);
  assert.equal(await checkout(learner(2), "LAUNCH"), 409);
  assert.equal([...rows.keys()].filter((k) => k.endsWith("|ENT#premium")).length, 1);
});
test("a free code switched off on another server grants nothing", async () => {
  await seed([{ code: "GONE", percentOff: 100, active: true }]);
  savedElsewhere([{ code: "GONE", percentOff: 100, active: false }]);
  assert.equal(await checkout(learner(1), "GONE"), 409);
  assert.equal([...rows.keys()].some((k) => k.endsWith("|ENT#premium")), false);
});
