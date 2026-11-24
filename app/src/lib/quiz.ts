import type { Content, Progress, Question, QuizMode } from "../types";
import { TEST } from "../config";
import { provinceQuestions } from "./province";

function shuffle<T>(a: T[]): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}

/** Weight: unseen and previously-wrong questions come up more often. */
function weight(q: Question, p?: Progress) {
  const s = p?.stats[q.id];
  if (!s || s.seen === 0) return 3;
  const acc = s.right / s.seen;
  return 1 + (1 - acc) * 4;
}

function weightedPick(pool: Question[], n: number, p?: Progress): Question[] {
  const items = pool.map((q) => ({ q, k: Math.random() ** (1 / weight(q, p)) })); // Efraimidis–Spirakis
  return items.sort((a, b) => b.k - a.k).slice(0, n).map((x) => x.q);
}

/** Exam simulator: 20 questions spread across chapters (like the real test), biased toward weak spots. */
function mockTest(c: Content, p?: Progress): Question[] {
  const byChapter = new Map<string, Question[]>();
  c.questions.forEach((q) => byChapter.set(q.chapter, [...(byChapter.get(q.chapter) ?? []), q]));
  const total = c.questions.length;
  const picked: Question[] = [];
  for (const [, qs] of byChapter) picked.push(...weightedPick(qs, Math.max(1, Math.round((qs.length / total) * TEST.questions)), p));
  const ids = new Set(picked.map((q) => q.id));
  const rest = c.questions.filter((q) => !ids.has(q.id));
  return shuffle([...picked, ...weightedPick(rest, Math.max(0, TEST.questions - picked.length), p)]).slice(0, TEST.questions);
}

/** One question about the learner's province replaces a random question (exam simulator and smart test). */
function withProvince(qs: Question[], prov: Question[]): Question[] {
  if (!prov.length || !qs.length) return qs;
  const out = [...qs];
  out[Math.floor(Math.random() * out.length)] = prov[Math.floor(Math.random() * prov.length)];
  return out;
}

/** `province` is the learner's two-letter code (Settings); it adds province questions where they belong. */
export function buildQuiz(c: Content, mode: QuizMode, arg: string | undefined, p?: Progress, province?: string): Question[] {
  const prov = provinceQuestions(c, province);
  const byId = new Map([...c.questions, ...prov].map((q) => [q.id, q]));
  switch (mode) {
    case "province": // "Your province" practice set (free for everyone)
      return shuffle(provinceQuestions(c, arg ?? province));
    case "free": {
      const t = c.freeTests.find((f) => f.id === arg) ?? c.freeTests[0];
      return t.questionIds.map((id) => byId.get(id)!).filter(Boolean);
    }
    case "chapter":
      // Free users only have the free questions of each chapter in their bundle, so this is their short chapter quiz.
      return weightedPick(c.questions.filter((q) => q.chapter === arg), 15, p);
    case "smart":
      return withProvince(smartTest(c, p), prov);
    case "retry": // the questions just missed in a test (ids passed by the results screen)
      return (arg ?? "").split(",").map((id) => byId.get(id)!).filter(Boolean);
    case "mistakes": {
      const wrong = c.questions.filter((q) => { const s = p?.stats[q.id]; return s && s.lastWrongAt && (!s.lastRightAt || s.lastWrongAt > s.lastRightAt); });
      return shuffle(wrong).slice(0, 20);
    }
    case "marathon":
      return shuffle(c.questions);
    case "mock":
    default:
      return withProvince(mockTest(c, p), prov);
  }
}

/** Total answers recorded (smart test needs some history to find weak spots). */
export const answeredCount = (p?: Progress) => Object.values(p?.stats ?? {}).reduce((n, s) => n + s.seen, 0);
export const SMART_MIN_ANSWERS = 10;

/** Chapters ordered weakest first (accuracy on seen questions; unseen chapters count as weak). */
export function weakChapters(c: Content, p?: Progress): string[] {
  const score = (ch: string) => {
    const qs = c.questions.filter((q) => q.chapter === ch);
    let seen = 0, right = 0;
    for (const q of qs) { const s = p?.stats[q.id]; if (s) { seen += s.seen; right += s.right; } }
    return seen ? right / seen : 0.4; // never practised ≈ weak, but below chapters you keep missing
  };
  return [...c.chapters].sort((a, b) => score(a.id) - score(b.id) || a.order - b.order).map((x) => x.id);
}

/** Smart test: 70% from the three weakest chapters, 30% review from the rest. */
function smartTest(c: Content, p?: Progress): Question[] {
  const weak = new Set(weakChapters(c, p).slice(0, 3));
  const nWeak = Math.round(TEST.questions * 0.7);
  const fromWeak = weightedPick(c.questions.filter((q) => weak.has(q.chapter)), nWeak, p);
  const ids = new Set(fromWeak.map((q) => q.id));
  const review = weightedPick(c.questions.filter((q) => !ids.has(q.id)), TEST.questions - fromWeak.length, p);
  return shuffle([...fromWeak, ...review]);
}

/** Local calendar date, e.g. "2026-11-22". */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Question of the day: the same question all day, a different one each day, from what this user can access. */
export function dailyQuestion(c: Content, date = today()): Question | undefined {
  if (!c.questions.length) return undefined;
  let h = 0; for (const ch of date) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pool = [...c.questions].sort((a, b) => a.id.localeCompare(b.id));
  return pool[h % pool.length];
}

/** Flashcards — Leitner boxes. Knowing a card moves it up a box (seen again later); missing it sends it back to box 0. */
const BOX_DAYS = [0, 1, 3, 7, 14, 30];
export function nextCard(box: number, knew: boolean, now = new Date()) {
  const nb = knew ? Math.min(box + 1, BOX_DAYS.length - 1) : 0;
  const due = new Date(now.getTime() + BOX_DAYS[nb] * 86_400_000);
  if (!knew) due.setMinutes(due.getMinutes() + 10); // missed cards return later in the same session
  return { box: nb, due: due.toISOString() };
}

/** Shuffle answer order per attempt (so people learn facts, not positions). Returns display order → original index. */
export function optionOrder(q: Question): number[] {
  if (q.type === "tf" || q.options.length === 2) return [0, 1]; // true / false: always in that order
  return shuffle(q.options.map((_, i) => i));
}

/** 0–100 readiness: accuracy over chapters, penalizing unseen material. */
export function readiness(c: Content, p: Progress): number {
  if (!c.questions.length) return 0;
  let sum = 0;
  for (const q of c.questions) {
    const s = p.stats[q.id];
    if (s?.seen) sum += Math.min(1, s.right / s.seen) * Math.min(1, s.seen / 2 + 0.5);
  }
  return Math.round((sum / c.questions.length) * 100);
}

export function chapterMastery(c: Content, p: Progress, chapter: string) {
  const qs = c.questions.filter((q) => q.chapter === chapter);
  const seen = qs.filter((q) => p.stats[q.id]?.seen);
  const right = qs.filter((q) => { const s = p.stats[q.id]; return s && s.right / s.seen >= 0.5 && s.right > 0; });
  return { total: qs.length, seen: seen.length, mastered: right.length };
}
