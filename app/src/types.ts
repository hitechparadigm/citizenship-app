import type { Localized } from "./i18n";

export interface Chapter { id: string; order: number; icon?: string; title: Localized }
export interface Lesson { id: string; chapter: string; order: number; free?: boolean; locked?: boolean; title: Localized; body?: Localized; audioUrl?: string;
  /** Locked lessons (free tier): the opening paragraph, shown before the Premium offer. */
  preview?: Localized }
export interface Question {
  id: string; chapter: string; prompt: Localized; options: Localized[]; correct: number;
  explanation?: Localized; province?: string | null; freeSet?: number | null;
  /** Short history behind the answer, shown after answering (always on a wrong answer). */
  story?: Localized; lesson?: string;
  /** "tf" = true/false question (options are True, False). */
  type?: "tf";
}
export interface GlossaryItem { id?: string; tag?: string | null; term: Localized | string; def: Localized | string }
export interface FreeTest { id: string; title: Localized; questionIds: string[] }

export interface Content {
  version: string;
  chapters: Chapter[];
  lessons: Lesson[];
  glossary: GlossaryItem[];
  questions: Question[];
  freeTests: FreeTest[];
  counts?: { questions: number; lessons: number; glossary: number; byChapter?: Record<string, number> };
  officials?: Officials;
}

/** Who's who — office-holders the test can ask about (edited in Admin → Who's who). */
export interface Officials {
  asOf: string | null;
  federal: { role: Localized; name: string; nameFr?: string }[];
  provinces: Record<string, { premier?: string; crown?: string }>;
}

export interface Attempt {
  id: string; mode: QuizMode; at: string; score: number; total: number; seconds: number;
  answers: { q: string; a: number; ok: boolean }[];
}
export type QuizMode = "free" | "mock" | "chapter" | "mistakes" | "marathon" | "smart" | "retry" | "province";

/** Saved only for Premium users (locally + synced to the server). */
export interface Progress {
  attempts: Attempt[];
  stats: Record<string, { seen: number; right: number; lastWrongAt?: string; lastRightAt?: string }>;
  lessonsDone: string[];
  /** Flashcards (Leitner boxes): card id → box (0–5) and next due date. Card ids: "g:<term>" or "q:<question id>". */
  cards?: Record<string, { box: number; due: string }>;
  updatedAt: string;
}

export interface Settings {
  lang: "auto" | "en" | "fr" | "uk";   // "auto" = follow the phone/browser language
  theme: "system" | "light" | "dark";
  /** 2 = night look is the default (older saved settings get migrated once). */
  themeV?: number;
  /** Text and UI size on the web (phones follow the system text size). */
  textSize?: "m" | "l" | "xl";
  testDate?: string;      // ISO date
  reminderHour?: number;  // 0-23, undefined = off
  onboarded?: boolean;    // first-run setup finished or skipped
  province?: string;      // two-letter code, e.g. "ON"
  /** Question of the day (kept on the device for everyone, free users included). */
  daily?: { date: string; qid: string; answer?: number };
  streak?: { count: number; last: string };  // consecutive days with the daily question answered
  /** Best score on each free practice test, kept on the device (free users have no synced progress). */
  freeBest?: Record<string, number>;
}

export interface Device { id: string; name: string; first: string; last: string; current: boolean }
export interface Me {
  sub: string; email?: string; admin?: boolean;
  /** Premium is usable on THIS device right now. */
  premium: boolean;
  /** The account has active Premium (it may still be blocked on this device by the 3-device limit). */
  entitled?: boolean;
  /** When Premium ends (ISO date); null = no end date. */
  premiumUntil?: string | null;
  /** The current Premium is the free trial. */
  trial?: boolean;
  /** Length of the free trial this account can still start (0 = none available). */
  trialDays?: number;
  /** Premium is active on 3 other devices; the user must remove one to use it here. */
  deviceLimit?: boolean;
  devices?: Device[];
}
