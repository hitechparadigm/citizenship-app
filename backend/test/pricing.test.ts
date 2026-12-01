// Prices are computed only on the server (AGENTS.md rule 6), so these rules decide what customers pay.
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeOffer, saleIsLive, type Pricing } from "../src/lib/pricing";

const day = 86_400_000;
const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();
const base = (extra: Partial<Pricing> = {}): Pricing => ({ currency: "CAD", basePrice: 14.99, coupons: [], ...extra });

test("no sale, no code: full price", () => {
  const o = computeOffer(base());
  assert.equal(o.price, 14.99);
  assert.equal(o.percentOff, 0);
  assert.equal(o.source, null);
  assert.equal(o.codeStatus, null);
});

test("a valid code applies, case-insensitively and trimmed", () => {
  const o = computeOffer(base({ coupons: [{ code: "QUIZ30", percentOff: 30, active: true }] }), "  quiz30 ");
  assert.equal(o.price, 10.49);
  assert.equal(o.source, "code");
  assert.equal(o.code, "QUIZ30");
  assert.equal(o.codeStatus, "valid");
});

test("unknown, inactive, expired and used-up codes give full price and say invalid", () => {
  const coupons = [
    { code: "OFF", percentOff: 50, active: false },
    { code: "OLD", percentOff: 50, active: true, expiresAt: iso(-day) },
    { code: "GONE", percentOff: 50, active: true, maxUses: 2, uses: 2 },
  ];
  for (const code of ["NOPE", "OFF", "OLD", "GONE"]) {
    const o = computeOffer(base({ coupons }), code);
    assert.equal(o.price, 14.99, code);
    assert.equal(o.codeStatus, "invalid", code);
    assert.equal(o.code, null, code);
  }
});

test("a sale and a code don't stack: the bigger discount wins", () => {
  const sale = { active: true, percentOff: 40 };
  const small = computeOffer(base({ sale, coupons: [{ code: "TEN", percentOff: 10, active: true }] }), "TEN");
  assert.equal(small.percentOff, 40);
  assert.equal(small.source, "sale");
  assert.equal(small.price, 8.99);
  const big = computeOffer(base({ sale, coupons: [{ code: "HALF", percentOff: 50, active: true }] }), "HALF");
  assert.equal(big.percentOff, 50);
  assert.equal(big.source, "code");
  assert.equal(big.price, 7.5);
});

test("a 100% code makes the price exactly 0, never negative", () => {
  const o = computeOffer(base({ coupons: [{ code: "FREE", percentOff: 100, active: true }] }), "FREE");
  assert.equal(o.price, 0);
});

test("prices are rounded to cents", () => {
  const o = computeOffer(base({ coupons: [{ code: "C33", percentOff: 33, active: true }] }), "C33");
  assert.equal(o.price, 10.04);
});

test("sale window: not before it starts, not after it ends, not when switched off", () => {
  assert.equal(saleIsLive({ active: true, percentOff: 20 }), true);
  assert.equal(saleIsLive({ active: false, percentOff: 20 }), false);
  assert.equal(saleIsLive({ active: true, percentOff: 0 }), false);
  assert.equal(saleIsLive({ active: true, percentOff: 20, startsAt: iso(day) }), false);
  assert.equal(saleIsLive({ active: true, percentOff: 20, endsAt: iso(-day) }), false);
  assert.equal(saleIsLive({ active: true, percentOff: 20, startsAt: iso(-day), endsAt: iso(day) }), true);
});

test("the quiz offer shows only a valid code, and never a 100% code", () => {
  const ok = computeOffer(base({ quizCode: "QUIZ30", coupons: [{ code: "QUIZ30", percentOff: 30, active: true }] }));
  assert.deepEqual(ok.quizOffer, { code: "QUIZ30", percentOff: 30, expiresAt: null });
  const free = computeOffer(base({ quizCode: "FREE", coupons: [{ code: "FREE", percentOff: 100, active: true }] }));
  assert.equal(free.quizOffer, null);
  const expired = computeOffer(base({ quizCode: "OLD", coupons: [{ code: "OLD", percentOff: 30, active: true, expiresAt: iso(-day) }] }));
  assert.equal(expired.quizOffer, null);
});
