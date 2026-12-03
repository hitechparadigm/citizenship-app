// Shape of the fun-quiz bank (content/source/fun.mjs), which is published on the website with no other check.
// Entry: [prompt [en, fr], ... ] = [promptEN, promptFR, [[ansEN, ansFR] x4, first is correct], [factEN, factFR]].
import { test } from "node:test";
import assert from "node:assert/strict";
import fun from "../source/fun.mjs";

const text = (s) => typeof s === "string" && s.trim().length > 0;
const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, " ");

// Returns a list of problems for a bank; empty when it is well formed.
export function funProblems(bank) {
  const errs = [];
  const seen = new Map();
  bank.forEach((e, i) => {
    const at = `entry ${i}`;
    if (!Array.isArray(e) || e.length !== 4) return errs.push(`${at}: expected [promptEN, promptFR, options, fact]`);
    const [en, fr, opts, fact] = e;
    if (!text(en) || !text(fr)) errs.push(`${at}: prompt needs English and French text`);
    if (!Array.isArray(opts) || opts.length !== 4) errs.push(`${at}: needs exactly 4 options`);
    else {
      opts.forEach((o, j) => {
        if (!Array.isArray(o) || !text(o[0]) || !text(o[1])) errs.push(`${at}: option ${j} needs English and French text`);
      });
      for (const lang of [0, 1]) {
        const v = opts.map((o) => (Array.isArray(o) && text(o[lang]) ? norm(o[lang]) : null)).filter(Boolean);
        // The first option is the only correct one: no other option may repeat it.
        if (v.length && v.slice(1).includes(v[0])) errs.push(`${at}: another option repeats the correct answer (${lang ? "fr" : "en"})`);
        if (new Set(v).size !== v.length) errs.push(`${at}: duplicate options (${lang ? "fr" : "en"})`);
      }
    }
    if (!Array.isArray(fact) || !text(fact[0]) || !text(fact[1])) errs.push(`${at}: explanation needs English and French text`);
    if (text(en)) {
      const k = norm(en);
      if (seen.has(k)) errs.push(`${at}: duplicate prompt, same as entry ${seen.get(k)}`);
      else seen.set(k, i);
    }
  });
  return errs;
}

test("fun bank: every entry is well formed and prompts are unique", () => {
  assert.ok(fun.length >= 100, "bank unexpectedly small");
  assert.deepEqual(funProblems(fun), []);
});

test("fun bank: the check fails when an entry is broken", () => {
  const copy = () => JSON.parse(JSON.stringify(fun));
  const cases = {
    "missing French prompt": (b) => { b[0][1] = ""; },
    "missing explanation": (b) => { b[0][3] = ["", ""]; },
    "wrong-answer text equals correct": (b) => { b[0][2][1][0] = b[0][2][0][0]; },
    "three options": (b) => { b[0][2].pop(); },
    "duplicate prompt": (b) => { b[1][0] = b[0][0]; },
  };
  for (const [name, mutate] of Object.entries(cases)) {
    const b = copy();
    mutate(b);
    assert.notDeepEqual(funProblems(b), [], name);
  }
});
