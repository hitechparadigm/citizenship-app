// The coach sends only the lessons relevant to the question. These tests use the real lessons and questions, so a
// content change that breaks retrieval shows up here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildIndex, search, retrieve, needsWholeGuide, tokens, type Part } from "../src/lib/retrieval";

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

// ── A study session that moves between chapters ──
import { retrieve } from "../src/lib/retrieval";
const ids = (lg: "en" | "fr", latest: string, context = "") => (retrieve(idx[lg], latest, context, 4) ?? []).map((p) => p.id);
const chapterOf = (id: string) => seed.lessons.find((l: any) => l.id === id)?.chapter ?? "glossary";

test("session: a new topic in the same conversation finds the new topic's lessons, not the old one's", () => {
  const rights = "What is habeas corpus?";
  const confed = ids("en", "Now tell me about the Fathers of Confederation", rights);
  assert.ok(confed.slice(0, 2).some((id) => chapterOf(id) === "history"), `confederation: ${confed}`);
  const exports = ids("en", "And what does Canada export to the United States?", `${rights}\nNow tell me about the Fathers of Confederation`);
  assert.ok(exports.slice(0, 2).some((id) => chapterOf(id) === "economy"), `exports: ${exports}`);
  const fr = ids("fr", "Parle-moi maintenant des symboles du Canada, comme le drapeau", "Qu’est-ce que l’habeas corpus?");
  assert.ok(fr.slice(0, 2).some((id) => chapterOf(id) === "symbols"), `symboles: ${fr}`);
});

test("session: a follow-up with no topic of its own stays on the previous topic", () => {
  const out = ids("en", "why?", "What is habeas corpus?\nIt is the right to challenge unlawful detention.");
  assert.ok(out.length > 0 && out.some((id) => id === "rights-1" || id.startsWith("g:habeas")), `follow-up: ${out}`);
});

test("session: explaining a practice question uses that question's lesson even if the message is generic", () => {
  const q = seed.questions.find((x: any) => x.id === "q_9af74ca8a2"); // Magna Carta
  const out = ids("en", "Explain why my answer was wrong", `${q.prompt.en} ${q.options[q.correct].en}`);
  assert.ok(out.includes("rights-1"), `practice question: ${out}`);
});

test("session: a question we can't match at all gets the whole guide, not a guess", () => {
  assert.equal(retrieve(idx.en, "Які основні свободи захищає Хартія?", "", 4), null);
  assert.equal(retrieve(idx.en, "", "", 4), null);
});

test("words like \"matter\" or \"important\" don't outrank the topic (1867 finds the Confederation lesson)", () => {
  // The coach calls retrieve() with k = 4. "1867" is in five lessons, so filler words used to push the Confederation lesson out.
  for (const q of ["Why does 1867 matter in Canadian history?", "Why is 1867 important?", "What happened in 1867?"]) {
    const ids = (retrieve(idx.en, q, "", 4) ?? []).map((p) => p.id);
    assert.ok(ids.includes("history-5"), `${q} -> ${ids.join(", ")}`);
  }
});
