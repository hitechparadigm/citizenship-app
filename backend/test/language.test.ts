// The coach answers in French when the question is French or the app is French. Detection is checked on the app's own
// questions, which are real examples of how learners phrase things.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { message, replyLanguage, writtenLanguage } from "../src/lib/language";

const seed = JSON.parse(readFileSync(new URL("../../content/dist/seed.json", import.meta.url), "utf8"));
const prompts = (lg: "en" | "fr"): string[] => seed.questions.map((q: any) => q.prompt[lg]);

function rates(lg: "en" | "fr", right: string) {
  const got = prompts(lg).map(writtenLanguage);
  const wrong = got.filter((g) => g !== right && g !== "unknown").length;
  const unknown = got.filter((g) => g === "unknown").length;
  return { n: got.length, wrong, unknown, correct: got.filter((g) => g === right).length };
}

test("French questions are detected as French (and never as English)", () => {
  const r = rates("fr", "fr");
  console.log(`  FR prompts: ${r.correct}/${r.n} fr, ${r.wrong} misread, ${r.unknown} unclear`);
  assert.ok(r.wrong / r.n <= 0.01, `${r.wrong} French prompts misread`);
  assert.ok(r.correct / r.n >= 0.9, `only ${r.correct} of ${r.n} recognised`);
});

test("English questions are detected as English (and never as French)", () => {
  const r = rates("en", "en");
  console.log(`  EN prompts: ${r.correct}/${r.n} en, ${r.wrong} misread, ${r.unknown} unclear`);
  assert.ok(r.wrong / r.n <= 0.01, `${r.wrong} English prompts misread`);
  assert.ok(r.correct / r.n >= 0.9, `only ${r.correct} of ${r.n} recognised`);
});

test("other languages are recognised as other", () => {
  for (const q of ["¿Cuáles son las libertades fundamentales de la Carta?", "Які основні свободи захищає Хартія?", "加拿大的首都是哪里", "Quais são os direitos dos cidadãos canadenses?", "ما هي حقوق المواطن الكندي؟", "ਕੈਨੇਡਾ ਦੀ ਰਾਜਧਾਨੀ ਕਿਹੜੀ ਹੈ", "Qual è la capitale del Canada?"]) {
    assert.equal(writtenLanguage(q), "other", q);
  }
});

test("short or unclear text is left to the app language", () => {
  for (const q of ["Louis Riel?", "habeas corpus", "1867", ""]) assert.notEqual(writtenLanguage(q), "other", q);
});

test("French if the question is French or the app is French; English only when both are English", () => {
  assert.deepEqual(replyLanguage("en", "Quelles sont les libertés fondamentales de la Charte?"), { reply: "fr", guide: "fr" });
  assert.deepEqual(replyLanguage("fr", "What is habeas corpus?"), { reply: "fr", guide: "fr" });
  assert.deepEqual(replyLanguage("fr", "Qu’est-ce que l’habeas corpus?"), { reply: "fr", guide: "fr" });
  assert.deepEqual(replyLanguage("fr", "Louis Riel?"), { reply: "fr", guide: "fr" });
  assert.deepEqual(replyLanguage("en", "What is habeas corpus?"), { reply: "en", guide: "en" });
  assert.deepEqual(replyLanguage("en", "Louis Riel?"), { reply: "en", guide: "en" });
});

test("another language is answered in that language, with key terms in the app's language", () => {
  assert.deepEqual(replyLanguage("en", "¿Qué es el habeas corpus en Canadá?"), { reply: "other", guide: "en" });
  assert.deepEqual(replyLanguage("fr", "Які основні свободи захищає Хартія?"), { reply: "other", guide: "fr" });
});

test("every message exists in English and French, with its placeholders filled", () => {
  for (const key of ["ask", "tooLong", "unavailable", "noAnswer", "offTopic"] as const) {
    for (const lg of ["en", "fr"] as const) {
      const m = message(key, lg, { n: 600 });
      assert.ok(m.length > 5 && !m.includes("{"), `${key} ${lg}`);
    }
  }
  assert.ok(message("unavailable", "fr").includes("pas disponible"));
  assert.ok(message("tooLong", "fr", { n: 600 }).includes("600"));
});
