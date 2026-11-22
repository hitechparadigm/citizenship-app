import type { Localized } from "./i18n";

export interface Chapter { id: string; order: number; icon?: string; title: Localized }
export interface Lesson { id: string; chapter: string; order: number; free?: boolean; locked?: boolean; title: Localized; body?: Localized; audioUrl?: string }
export interface Question {
  id: string; chapter: string; prompt: Localized; options: Localized[]; correct: number;
  explanation?: Localized; province?: string | null; freeSet?: number | null;
}
export interface GlossaryItem { id?: string; term: Localized | string; def: Localized | string }
export interface FreeTest { id: string; title: Localized; questionIds: string[] }

export interface Content {
  version: string;
  chapters: Chapter[];
  lessons: Lesson[];
  glossary: GlossaryItem[];
  questions: Question[];
  freeTests: FreeTest[];
  counts?: { questions: number; lessons: number; glossary: number };
}

export interface Attempt {
  id: string; mode: QuizMode; at: string; score: number; total: number; seconds: number;
  answers: { q: string; a: number; ok: boolean }[];
}
export type QuizMode = "free" | "mock" | "chapter" | "mistakes" | "marathon";

/** Saved only for Premium users (locally + synced to the server). */
export interface Progress {
  attempts: Attempt[];
  stats: Record<string, { seen: number; right: number; lastWrongAt?: string; lastRightAt?: string }>;
  lessonsDone: string[];
  updatedAt: string;
}

export interface Settings {
  lang: "auto" | "en" | "fr" | "uk";   // "auto" = follow the phone/browser language
  theme: "system" | "light" | "dark";
  testDate?: string;      // ISO date
  reminderHour?: number;  // 0-23, undefined = off
}

export interface Me { sub: string; email?: string; premium: boolean; admin?: boolean }
