import type { Content, Progress, Question, QuizMode } from "../types";
import { TEST } from "../config";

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

export function buildQuiz(c: Content, mode: QuizMode, arg: string | undefined, p?: Progress): Question[] {
  const byId = new Map(c.questions.map((q) => [q.id, q]));
  switch (mode) {
    case "free": {
      const t = c.freeTests.find((f) => f.id === arg) ?? c.freeTests[0];
      return t.questionIds.map((id) => byId.get(id)!).filter(Boolean);
    }
    case "chapter":
      return weightedPick(c.questions.filter((q) => q.chapter === arg), 15, p);
    case "mistakes": {
      const wrong = c.questions.filter((q) => { const s = p?.stats[q.id]; return s && s.lastWrongAt && (!s.lastRightAt || s.lastWrongAt > s.lastRightAt); });
      return shuffle(wrong).slice(0, 20);
    }
    case "marathon":
      return shuffle(c.questions);
    case "mock":
    default:
      return mockTest(c, p);
  }
}

/** Shuffle answer order per attempt (so people learn facts, not positions). Returns display order → original index. */
export function optionOrder(q: Question): number[] {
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
