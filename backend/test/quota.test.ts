// The coach spends money on every question. These tests check the limits hold, including under parallel requests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PLANS, planOf, reserveQuestion, type Store } from "../src/lib/quota";

// In-memory store with the same all-or-nothing behaviour as the DynamoDB conditional update.
function memory(): Store & { n: Map<string, number> } {
  const n = new Map<string, number>();
  return {
    n,
    async reserve(pk, sk, limit) { await new Promise((r) => setTimeout(r, Math.random() * 3)); const k = `${pk}|${sk}`, v = n.get(k) ?? 0; if (v >= limit) return false; n.set(k, v + 1); return true; },
    async release(pk, sk) { const k = `${pk}|${sk}`; if ((n.get(k) ?? 0) > 0) n.set(k, n.get(k)! - 1); },
  };
}
const DAY = "2026-12-02";

test("plans: free 3 in total, trial 10 a day, paid Premium 50 a day", () => {
  assert.deepEqual(PLANS.free, { limit: 3, per: "total" });
  assert.deepEqual(PLANS.trial, { limit: 10, per: "day" });
  assert.deepEqual(PLANS.premium, { limit: 50, per: "day" });
  assert.equal(planOf({ premium: false }), "free");
  assert.equal(planOf({ premium: true, trial: true }), "trial");
  assert.equal(planOf({ premium: true, trial: false }), "premium");
});

test("a free account gets exactly 3 questions", async () => {
  const s = memory(); let ok = 0;
  for (let i = 0; i < 6; i++) if ((await reserveQuestion(s, "free", "u1", DAY, 1000)).ok) ok++;
  assert.equal(ok, 3);
});

test("50 parallel requests from one free account get exactly 3 answers (no check-then-increment race)", async () => {
  const s = memory();
  const holds = await Promise.all(Array.from({ length: 50 }, () => reserveQuestion(s, "free", "attacker", DAY, 1000)));
  assert.equal(holds.filter((h) => h.ok).length, 3);
});

test("the free allowance does not reset the next day; a Premium or trial allowance does", async () => {
  const s = memory();
  for (let i = 0; i < 3; i++) await reserveQuestion(s, "free", "u", DAY, 1000);
  assert.equal((await reserveQuestion(s, "free", "u", "2026-12-03", 1000)).ok, false);
  for (let i = 0; i < 10; i++) await reserveQuestion(s, "trial", "t", DAY, 1000);
  assert.equal((await reserveQuestion(s, "trial", "t", DAY, 1000)).ok, false);
  assert.equal((await reserveQuestion(s, "trial", "t", "2026-12-03", 1000)).ok, true);
});

test("a global daily cap stops a flood from many accounts", async () => {
  const s = memory();
  const holds = await Promise.all(Array.from({ length: 200 }, (_, i) => reserveQuestion(s, "free", `farm-${i}`, DAY, 25)));
  assert.equal(holds.filter((h) => h.ok).length, 25);
  assert.ok(holds.filter((h) => !h.ok).every((h) => !h.ok && h.reason === "busy"));
});

test("a learner who is out of questions never touches the shared budget (can't make it look busy for others)", async () => {
  const s = memory();
  for (let i = 0; i < 3; i++) await reserveQuestion(s, "free", "u", DAY, 10);
  const used = s.n.get("STATS|COACHCAP#" + DAY);
  const denied = await Promise.all(Array.from({ length: 20 }, () => reserveQuestion(s, "free", "u", DAY, 10)));
  assert.ok(denied.every((h) => !h.ok && h.reason === "limit"));
  assert.equal(s.n.get("STATS|COACHCAP#" + DAY), used);
});

test("a failed request gives its question back, once", async () => {
  const s = memory();
  const h = await reserveQuestion(s, "free", "u", DAY, 10);
  assert.ok(h.ok);
  if (h.ok) { await h.release(); await h.release(); }
  let ok = 0;
  for (let i = 0; i < 5; i++) if ((await reserveQuestion(s, "free", "u", DAY, 10)).ok) ok++;
  assert.equal(ok, 3);
});

test("when the product is busy, learners keep their questions", async () => {
  const s = memory();
  await Promise.all(Array.from({ length: 5 }, (_, i) => reserveQuestion(s, "free", `a${i}`, DAY, 5))); // uses the whole shared budget
  const late = await reserveQuestion(s, "free", "late", DAY, 5);
  assert.ok(!late.ok && late.reason === "busy");
  assert.equal(s.n.get("USER#late|COACH") ?? 0, 0);
});
