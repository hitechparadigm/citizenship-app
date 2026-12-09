// Builds content bundles from content/source/*.mjs
//   node content/build.mjs
// Outputs:
//   content/dist/seed.json        full content (for DynamoDB seeding via scripts/seed.mjs)
//   app/src/data/free.json        free bundle shipped inside the app (3 free tests + chapter list + free lessons)
import { writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { questions as base } from "./source/questions.mjs";
import { chapters, lessons, glossary } from "./source/lessons.mjs";
import { stories } from "./source/stories.mjs";
import { officials } from "./source/officials.mjs";

const here = dirname(fileURLToPath(import.meta.url));
// Extra question batches: content/source/questions/*.mjs, each exporting `questions` in the same format.
const extraDir = join(here, "source", "questions");
let raw = [...base];
for (const f of readdirSync(extraDir).filter((f) => f.endsWith(".mjs")).sort()) {
  raw = raw.concat((await import(pathToFileURL(join(extraDir, f)))).questions);
}
// French: content/source/fr/*.mjs export `fr` = { "<English prompt>": [promptFr, [correctFr, wrongFr…] (same order as EN source), explanationFr] }
//         and optionally `lessonsFr` = { lessonId: { title, body } }, `glossaryFr` = { "<English term>": [termFr, defFr] }
const frDir = join(here, "source", "fr");
const FR = {}, LESSONS_FR = {}, GLOSSARY_FR = {};
for (const f of readdirSync(frDir).filter((f) => f.endsWith(".mjs")).sort()) {
  const m = await import(pathToFileURL(join(frDir, f)));
  Object.assign(FR, m.fr ?? {}); Object.assign(LESSONS_FR, m.lessonsFr ?? {}); Object.assign(GLOSSARY_FR, m.glossaryFr ?? {});
}
// Bilingual batches: content/source/bi/*.mjs export `items` = [{ ch, en: [prompt, [correct, …wrong], expl], fr: [same, same order] }]
// English and French are written together from the two guides, so neither is a translation of the other.
const biDir = join(here, "source", "bi");
for (const f of readdirSync(biDir).filter((f) => f.endsWith(".mjs")).sort()) {
  for (const it of (await import(pathToFileURL(join(biDir, f)))).items) {
    if (it.tf) {
      // True/false item (the real test uses these too): { ch, tf: true, en: [statement, isTrue, expl], fr: [statement, expl] }
      const [stmt, isTrue, expl] = it.en, [stmtFr, explFr] = it.fr;
      if (typeof isTrue !== "boolean" || !stmtFr || !explFr) throw new Error(`${f}: bad true/false item "${stmt}"`);
      const prompt = `True or false: ${stmt}`;
      raw.push([it.ch, prompt, ["True", "False"], expl, { tf: true, answer: isTrue }]);
      // French typography: after the colon the sentence continues in lowercase, unless it starts with a proper noun.
      const keep = /^(Agnes|Alexander|Jacques|Sir|Terry|Montréal|Toronto|Ottawa|Terre-Neuve|Ô Canada|Québec|Nunavut|Canada)\b/u.test(stmtFr);
      FR[prompt] = [`Vrai ou faux : ${keep ? stmtFr : stmtFr[0].toLocaleLowerCase("fr") + stmtFr.slice(1)}`, ["Vrai", "Faux"], explFr];
      continue;
    }
    if (it.en[1].length !== it.fr[1].length) throw new Error(`${f}: option count differs EN/FR for "${it.en[0]}"`);
    raw.push([it.ch, ...it.en]);
    FR[it.en[0]] = it.fr;
  }
}
const missingFr = [];
const FREE_SETS = 3, PER_SET = 20;

// deterministic PRNG so option order is stable between builds
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

const chapterIds = new Set(chapters.map((c) => c.id));
const seenPrompts = new Set();
const questions = raw.map(([chapter, prompt, opts, explanation, meta], i) => {
  if (!chapterIds.has(chapter)) throw new Error(`Q${i}: unknown chapter ${chapter}`);
  const tf = meta?.tf === true;
  if (opts.length !== (tf ? 2 : 4)) throw new Error(`Q${i}: needs ${tf ? 2 : 4} options`);
  if (new Set(opts).size !== opts.length) throw new Error(`Q${i}: duplicate options`);
  if (seenPrompts.has(prompt)) throw new Error(`Q${i}: duplicate prompt`);
  seenPrompts.add(prompt);
  const h = createHash("sha1").update(prompt).digest("hex");
  const r = rng(parseInt(h.slice(0, 8), 16));
  for (let k = 0; k < 5; k++) r();
  const order = tf ? [0, 1] : [0, 1, 2, 3]; // true/false keeps "True" first; the correct index is set below
  if (!tf) for (let k = 3; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  const fr = FR[prompt];
  if (!fr) missingFr.push(prompt);
  else if (fr[1].length !== opts.length) throw new Error(`FR option count mismatch: ${prompt}`);
  return {
    id: `q_${h.slice(0, 10)}`, // stable: derived from the English prompt
    chapter,
    prompt: fr ? { en: prompt, fr: fr[0] } : { en: prompt },
    options: order.map((k) => (fr ? { en: opts[k], fr: fr[1][k] } : { en: opts[k] })),
    correct: tf ? (meta.answer ? 0 : 1) : order.indexOf(0),
    ...(tf ? { type: "tf" } : {}),
    explanation: fr ? { en: explanation, fr: fr[2] } : { en: explanation },
    freeSet: null,
    status: "published",
  };
});

// Assign the 3 free tests: 16 four-option and 4 true/false questions each (2 true, 2 false), like the real test's mix of
// formats. Each format walks the chapters round-robin so every test covers every topic.
const FREE_TF = 4;
const sets = [[], [], []];
function fillSets(filter, perSet) {
  const pools = new Map(chapters.map((c) => [c.id, questions.filter((q) => q.chapter === c.id && filter(q))]));
  const have = [0, 0, 0];
  let s = 0;
  while (have.some((n) => n < perSet)) {
    let progressed = false;
    for (const c of chapters) {
      const pool = pools.get(c.id);
      if (!pool.length) continue;
      while (have[s] >= perSet) s = (s + 1) % FREE_SETS;
      const q = pool.shift();
      q.freeSet = s + 1;
      sets[s].push(q.id);
      have[s]++;
      s = (s + 1) % FREE_SETS;
      progressed = true;
      if (have.every((n) => n >= perSet)) break;
    }
    if (!progressed) throw new Error("Not enough questions for free sets");
  }
}
fillSets((q) => q.type !== "tf", PER_SET - FREE_TF);
fillSets((q) => q.type === "tf" && q.correct === 0, FREE_TF / 2);
fillSets((q) => q.type === "tf" && q.correct === 1, FREE_TF / 2);
// Mix the formats in each test (stable: seeded by the test number).
sets.forEach((ids, i) => { const r = rng(1000 + i); for (let k = ids.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [ids[k], ids[j]] = [ids[j], ids[k]]; } });

// Story cards (context after an answer) — validate references, then attach
const lessonIds = new Set(lessons.map((l) => l.id));
for (const [id, [lesson, en, fr]] of Object.entries(stories)) {
  const q = questions.find((x) => x.id === id);
  if (!q) throw new Error(`Story for unknown question ${id}`);
  if (!lessonIds.has(lesson)) throw new Error(`Story ${id}: unknown lesson ${lesson}`);
  if (!en || !fr) throw new Error(`Story ${id}: needs EN and FR`);
  q.story = { en, fr }; q.lesson = lesson;
}
const freeIds = sets.flat();
const freeWithoutStory = freeIds.filter((id) => !stories[id]);

// merge French lessons + glossary
for (const l of lessons) {
  const t = LESSONS_FR[l.id];
  if (t) { l.title = { ...l.title, fr: t.title }; l.body = { ...l.body, fr: t.body }; }
}
// Core terms (lessons.mjs + glossaryFr) plus bilingual batches in source/glossary/*.mjs ([tag, termEn, defEn, termFr, defFr])
const CORE_TAGS = { "Confederation": "history", "Constitutional monarchy": "government", "Habeas corpus": "rights", "Riding": "elections",
  "Royal Assent": "government", "Responsible government": "history", "Métis": "who", "Inuit": "who", "Premier": "government",
  "Lieutenant Governor": "government", "Commissioner": "government", "First-past-the-post": "elections", "Rule of law": "rights" };
const glossaryDir = join(here, "source", "glossary");
const extraTerms = [];
for (const f of readdirSync(glossaryDir).filter((f) => f.endsWith(".mjs")).sort()) extraTerms.push(...(await import(pathToFileURL(join(glossaryDir, f)))).terms);
const extraEn = new Set(extraTerms.map((t) => t[1].toLowerCase()));
const glossaryOut = [
  ...glossary.filter((g) => !extraEn.has(g.term.toLowerCase())).map((g) => {
    const t = GLOSSARY_FR[g.term];
    return { id: g.term, tag: CORE_TAGS[g.term] ?? null, term: { en: g.term, ...(t ? { fr: t[0] } : {}) }, def: { en: g.def, ...(t ? { fr: t[1] } : {}) } };
  }),
  ...extraTerms.map(([tag, te, de, tf, df]) => {
    if (!chapters.some((c) => c.id === tag)) throw new Error(`Glossary "${te}": unknown tag ${tag}`);
    if (!tf || !df) throw new Error(`Glossary "${te}": missing French`);
    return { id: te, tag, term: { en: te, fr: tf }, def: { en: de, fr: df } };
  }),
].sort((a, b) => a.term.en.localeCompare(b.term.en));
const unusedFr = Object.keys(FR).filter((p) => !seenPrompts.has(p));

const freeTests = sets.map((ids, i) => ({ id: `free-${i + 1}`, title: { en: `Free practice test ${i + 1}`, fr: `Test gratuit ${i + 1}` }, questionIds: ids }));
const version = new Date().toISOString();
const countByChapter = Object.fromEntries(chapters.map((c) => [c.id, questions.filter((q) => q.chapter === c.id).length]));
/** Free tier: only lessons ticked "free" in Admin → Lessons (by default only Chapter 1, Rights and Responsibilities). Every other lesson ships a preview. */
function freeLessons(ls) {
  return ls.map((l) => ({ ...l, free: !!l.free }));
}
/** The opening of a locked lesson (about 300 characters), shown before the Premium offer. */
function preview(body) {
  if (!body) return undefined;
  return Object.fromEntries(Object.entries(body).filter(([, v]) => v).map(([k, v]) => {
    let p = "";
    for (const para of v.split(/\n\s*\n/)) { p = p ? `${p}\n\n${para.trim()}` : para.trim(); if (p.length >= 180) break; }
    return [k, p.length > 320 ? p.slice(0, 300).replace(/\s+\S*$/, "") + "…" : p];
  }));
}
const lessonsOut = freeLessons(lessons);
const full = { version, chapters, lessons: lessonsOut, glossary: glossaryOut, questions, freeTests, officials, counts: { questions: questions.length, lessons: lessons.length, glossary: glossaryOut.length, byChapter: countByChapter } };

const free = {
  version,
  chapters,
  // locked lessons ship as title-only stubs so the Learn tab can show what Premium contains
  lessons: lessonsOut.map((l) => (l.free ? l : { id: l.id, chapter: l.chapter, order: l.order, title: l.title, free: false, locked: true, preview: preview(l.body) })),
  glossary: glossaryOut.slice(0, 5),
  questions: questions.filter((q) => q.freeSet),
  freeTests,
  officials,
  counts: { questions: questions.length, lessons: lessons.length, glossary: glossaryOut.length, byChapter: countByChapter },
};

function out(rel, data) {
  const p = join(here, "..", rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(data, null, 2));
  console.log("wrote", rel);
}
out("content/dist/seed.json", full);
out("app/src/data/free.json", free);
console.log(`${questions.length} questions, ${lessons.length} lessons, free sets:`, sets.map((x) => x.length).join("/"));
console.log(`Stories: ${Object.keys(stories).length} (free questions without a story: ${freeWithoutStory.length})`);
console.log(`French: ${questions.length - missingFr.length}/${questions.length} questions, ${lessons.filter((l) => l.body.fr).length}/${lessons.length} lessons, ${glossaryOut.filter((g) => g.def.fr).length}/${glossaryOut.length} glossary`);
if (unusedFr.length) console.log("⚠ French entries whose English prompt no longer exists:", unusedFr);
const dist = [0, 0, 0, 0]; questions.forEach((q) => dist[q.correct]++); console.log("correct-index distribution", dist);
