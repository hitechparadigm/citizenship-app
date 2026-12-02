// The coach sends only the lessons relevant to the question. These tests use the real lessons and questions, so a
// content change that breaks retrieval shows up here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildIndex, search, needsWholeGuide, tokens, type Part } from "../src/lib/retrieval";

const seed = JSON.parse(readFileSync(new URL("../../content/dist/seed.json", import.meta.url), "utf8"));
const parts = (lg: "en" | "fr"): Part[] => [
  ...seed.lessons.map((l: any) => ({ id: l.id, title: l.title[lg], text: `${l.title[lg]}\n${l.body[lg]}` })),
  ...seed.glossary.map((g: any) => ({ id: `g:${g.term.en}`, title: g.term[lg], text: `${g.term[lg]}: ${g.def[lg]}` })),
];
const idx = { en: buildIndex(parts("en")), fr: buildIndex(parts("fr")) };
const top = (lg: "en" | "fr", q: string, k = 4) => search(idx[lg], q, k).hits.map((h) => h.part.id);

test("everyday questions find the lesson that teaches them", () => {
  assert.ok(top("en", "What is habeas corpus?").some((id) => id === "rights-1" || id === "g:habeas corpus"), "habeas corpus");
  assert.ok(top("en", "Which freedoms does the Charter protect?").includes("rights-2"), "charter freedoms");
  assert.ok(top("en", "Who was Louis Riel?").some((id) => id.startsWith("history") || id.startsWith("who") || id.startsWith("g:")), "Riel");
  assert.ok(top("fr", "Quelles sont les libertés fondamentales de la Charte?").includes("rights-2"), "libertés (FR)");
  assert.ok(top("fr", "Qui était Louis Riel?").some((id) => id.startsWith("history") || id.startsWith("who")), "Riel (FR)");
});

test("a question in another language falls back to the whole guide", () => {
  for (const q of ["¿Cuáles son las libertades fundamentales?", "Які основні свободи захищає Хартія?", "加拿大的首都是哪里"]) {
    assert.equal(needsWholeGuide(search(idx.en, q, 4)), true, q);
  }
  assert.equal(needsWholeGuide(search(idx.en, "", 4)), true, "empty");
});

test("English and French questions are answered from retrieved lessons, not the fallback", () => {
  assert.equal(needsWholeGuide(search(idx.en, "How many seats are in the House of Commons?", 4)), false);
  assert.equal(needsWholeGuide(search(idx.fr, "Combien de sièges y a-t-il à la Chambre des communes?", 4)), false);
});

test("recall: for most practice questions, the top 4 lessons contain what the answer needs", () => {
  const stop = new Set(tokens("true false yes no"));
  for (const lg of ["en", "fr"] as const) {
    let n = 0, ok = 0;
    for (const q of seed.questions.filter((x: any) => x.options.length === 4)) {
      const key = [...new Set(tokens(String(q.options[q.correct][lg])))].filter((t) => !stop.has(t));
      if (!key.length) continue;
      n++;
      const hits = search(idx[lg], q.prompt[lg], 4);
      if (needsWholeGuide(hits)) { ok++; continue; } // falls back to everything
      const have = new Set(hits.hits.flatMap((h) => tokens(h.part.text)));
      if (key.filter((t) => have.has(t)).length / key.length >= 0.6) ok++;
    }
    const recall = ok / n;
    assert.ok(recall >= 0.85, `${lg}: only ${Math.round(recall * 100)}% of ${n} questions get what the answer needs`);
    console.log(`  recall ${lg}: ${Math.round(recall * 100)}% of ${n}`);
  }
});

test("the retrieved context is a small fraction of the guide", () => {
  const sizes = ["What is habeas corpus?", "Who were the Fathers of Confederation?", "What does the maple leaf stand for?", "What is the role of the Governor General?"]
    .map((q) => search(idx.en, q, 4).hits.reduce((n, h) => n + h.part.text.length, 0));
  const all = parts("en").reduce((n, p) => n + p.text.length, 0);
  for (const s of sizes) assert.ok(s < all * 0.2, `${s} of ${all} characters`);
});
