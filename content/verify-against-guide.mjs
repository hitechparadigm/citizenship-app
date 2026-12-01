#!/usr/bin/env node
// Checks every question against the official guide (content/reference/, fetched by content/fetch-guide.sh).
// For each question it looks for a guide page that contains the key terms of the correct answer (for true/false and
// yes/no questions, of the statement). Questions where no page contains most of those terms need a person to check
// them: the guide may word it differently, or may not support the answer. This finds candidates; it doesn't prove
// a question right. Usage: node content/verify-against-guide.mjs [--chapter rights] [--list]
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "content", "reference", "text-en");
if (!existsSync(dir)) { console.error("The guide is missing. Run: sh content/fetch-guide.sh"); process.exit(2); }
const chapterArg = process.argv.includes("--chapter") ? process.argv[process.argv.indexOf("--chapter") + 1] : null;
const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]/g, " ");
const stop = new Set("the a an of and to in on for by is are was were with or as at it its from that this be their they there which who what when where how why does did do not no yes true false canada canadian canadians people can may will has have had been being into than then also only more most one two each any all some such these those his her him she he we our you your about after before during over under between through other another".split(" "));
const stem = (w) => w.replace(/(ing|ed|es|s|ly)$/, "");
const terms = (s) => [...new Set(norm(s).split(/\s+/).filter((w) => w.length > 2 && !stop.has(w)).map(stem))];
const pages = readdirSync(dir).filter((f) => f.endsWith(".txt")).sort().map((f) => ({ f, words: new Set(norm(readFileSync(join(dir, f), "utf8")).split(/\s+/).map(stem)) }));

const seed = JSON.parse(readFileSync(join(root, "content", "dist", "seed.json"), "utf8"));
const rows = [];
for (const q of seed.questions) {
  if (chapterArg && q.chapter !== chapterArg) continue;
  const ans = String(q.options[q.correct].en);
  const isBool = /^(true|false|yes|no)\b/i.test(ans.trim());
  const text = isBool ? q.prompt.en : `${ans} ${q.prompt.en}`;
  const key = terms(isBool ? text : ans).length >= 2 ? terms(text) : terms(text);
  if (!key.length) continue;
  let best = { page: "-", hit: 0 };
  for (const p of pages) { const hit = key.filter((t) => p.words.has(t)).length / key.length; if (hit > best.hit) best = { page: p.f.replace(".txt", ""), hit }; }
  rows.push({ id: q.id, chapter: q.chapter, prompt: q.prompt.en, ans, hit: best.hit, page: best.page, bool: isBool });
}
const level = (r) => (r.hit >= 0.8 ? "strong" : r.hit >= 0.6 ? "partial" : "weak");
const byChapter = {};
for (const r of rows) { const c = (byChapter[r.chapter] ??= { strong: 0, partial: 0, weak: 0 }); c[level(r)]++; }
console.log("chapter      strong partial  weak   (strong = 80%+ of the key terms are on one guide page)");
for (const [c, v] of Object.entries(byChapter)) console.log(`${c.padEnd(12)} ${String(v.strong).padStart(6)} ${String(v.partial).padStart(7)} ${String(v.weak).padStart(5)}`);
const weak = rows.filter((r) => level(r) === "weak");
console.log(`\n${rows.length} questions checked; ${weak.length} weak (${Math.round((100 * weak.length) / rows.length)}%) need a person to check against the guide.`);
if (process.argv.includes("--list")) for (const r of weak) console.log(`${r.id} [${r.chapter}] ${r.prompt.slice(0, 90)} → ${r.ans.slice(0, 60)} (best ${r.page}, ${Math.round(r.hit * 100)}%)`);
