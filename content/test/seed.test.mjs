// Rules for the published content (content/dist/seed.json). Content accuracy is the product (AGENTS.md rule 1);
// these tests catch structural mistakes before they reach learners.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const seed = JSON.parse(readFileSync(new URL("../dist/seed.json", import.meta.url), "utf8"));
const free = JSON.parse(readFileSync(new URL("../../app/src/data/free.json", import.meta.url), "utf8"));
const chapters = new Set(seed.chapters.map((c) => c.id));
const both = (x) => typeof x?.en === "string" && x.en.trim() && typeof x?.fr === "string" && x.fr.trim();

test("ids are unique", () => {
  for (const kind of ["chapters", "lessons", "questions"]) {
    const ids = seed[kind].map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, kind);
  }
});

test("every question is bilingual, belongs to a chapter and has exactly one valid answer", () => {
  for (const q of seed.questions) {
    assert.ok(chapters.has(q.chapter), `${q.id}: chapter ${q.chapter}`);
    assert.ok(both(q.prompt), `${q.id}: prompt EN/FR`);
    assert.ok(both(q.explanation), `${q.id}: explanation EN/FR`);
    assert.ok(Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 4, `${q.id}: options`);
    q.options.forEach((o, i) => assert.ok(both(o), `${q.id}: option ${i} EN/FR`));
    assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length, `${q.id}: correct index`);
    assert.equal(new Set(q.options.map((o) => o.en.trim().toLowerCase())).size, q.options.length, `${q.id}: duplicate options`);
  }
});

test("every lesson is bilingual and belongs to a chapter", () => {
  for (const l of seed.lessons) {
    assert.ok(chapters.has(l.chapter), `${l.id}: chapter`);
    assert.ok(both(l.title), `${l.id}: title EN/FR`);
    assert.ok(both(l.body), `${l.id}: body EN/FR`);
  }
});

test("free tier: only Chapter 1 (Rights and Responsibilities) lessons are free", () => {
  const freeIds = seed.lessons.filter((l) => l.free).map((l) => l.id).sort();
  const rights = seed.lessons.filter((l) => l.chapter === "rights").map((l) => l.id).sort();
  assert.deepEqual(freeIds, rights);
});

test("the bundled free.json ships full text only for free lessons, and a bilingual preview for the rest", () => {
  for (const l of free.lessons) {
    if (l.locked) {
      assert.equal(l.body, undefined, `${l.id}: locked lesson must not ship its body`);
      assert.ok(both(l.preview), `${l.id}: preview EN/FR`);
    } else {
      assert.ok(seed.lessons.find((x) => x.id === l.id)?.free, `${l.id}: unlocked but not free`);
    }
  }
});

test("every free test mixes formats like the real test: 16 four-option and 4 true/false (2 true, 2 false)", () => {
  const byId = new Map(seed.questions.map((q) => [q.id, q]));
  for (const t of seed.freeTests) {
    const qs = t.questionIds.map((id) => byId.get(id));
    assert.equal(qs.filter((q) => q.options.length === 4).length, 16, t.id);
    const tf = qs.filter((q) => q.options.length === 2);
    assert.equal(tf.length, 4, t.id);
    assert.equal(tf.filter((q) => q.correct === 0).length, 2, `${t.id}: true answers`);
    assert.ok(qs.every((q) => q.story?.en && q.story?.fr), `${t.id}: every free question has a story card`);
  }
});

test("true/false answers are balanced: guessing True (or False) must not pay", () => {
  const tf = seed.questions.filter((q) => q.options.length === 2);
  const share = tf.filter((q) => q.correct === 0).length / tf.length;
  assert.ok(share >= 0.45 && share <= 0.55, `${Math.round(share * 100)}% of true/false answers are True`);
});

test("three free tests of 20 real questions, no repeats, every one bundled in free.json", () => {
  const byId = new Set(seed.questions.map((q) => q.id));
  const bundled = new Set(free.questions.map((q) => q.id));
  assert.equal(seed.freeTests.length, 3);
  const all = seed.freeTests.flatMap((t) => t.questionIds);
  for (const t of seed.freeTests) assert.equal(t.questionIds.length, 20, t.id);
  assert.equal(new Set(all).size, all.length, "a question appears in two free tests");
  for (const id of all) { assert.ok(byId.has(id), id); assert.ok(bundled.has(id), `${id} not in free.json`); }
});

test("the free bundle contains no Premium-only questions", () => {
  const freeIds = new Set(seed.freeTests.flatMap((t) => t.questionIds));
  for (const q of free.questions) assert.ok(freeIds.has(q.id), q.id);
});
