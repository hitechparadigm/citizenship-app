import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { captureFromUrl, getSrc } from "./lib/attribution";
import { Platform } from "react-native";
import type { Attempt, Content, Me, Progress, Settings } from "./types";
import { Key, Lang, detectLang, localeTag, translate } from "./i18n";
import { useLocales } from "expo-localization";
import { bundledContent, cachedContent, clearPremiumContent, refreshContent } from "./lib/content";
import { load, save } from "./lib/storage";
import * as auth from "./lib/auth";
import { api } from "./lib/api";
import { initPurchases, logOutPurchases, storeHasPremium } from "./lib/purchases";
import { demoMode } from "./config";
import { fetchOffer, type Offer } from "./lib/pricing";
import { nextCard, today } from "./lib/quiz";

const emptyProgress = (): Progress => ({ attempts: [], stats: {}, lessonsDone: [], updatedAt: new Date(0).toISOString() });

interface AppState {
  ready: boolean;
  content: Content;
  settings: Settings;
  /** Effective UI/content language (user choice, or device language when set to Automatic). */
  lang: Lang;
  me: Me | null;
  premium: boolean;
  progress: Progress;
  /** Current price / live sale (from Admin → Pricing). */
  offer: Offer | null;
  t: (k: Key) => string;
  setSettings: (s: Partial<Settings>) => void;
  signIn: () => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<Me | null>;
  recordAttempt: (a: Attempt) => void;
  toggleLesson: (id: string) => void;
  deleteAccount: () => Promise<void>;
  /** Clears answers, lessons and flashcards (on this device and, for Premium, on the server). */
  resetProgress: () => void;
  /** Question of the day: saves the answer and updates the daily streak (on the device, for everyone). */
  answerDaily: (qid: string, answer: number) => void;
  /** Flashcards (Premium): move a card between Leitner boxes. */
  recordCard: (id: string, knew: boolean) => void;
}

const Ctx = createContext<AppState | null>(null);
export const useApp = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside provider");
  return v;
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [content, setContent] = useState<Content>(bundledContent);
  const [settings, setSettingsState] = useState<Settings>({ lang: "auto", theme: "dark", themeV: 2 });
  const deviceLocales = useLocales(); // re-renders when the user changes the phone/browser language
  const lang: Lang = settings.lang === "auto" ? detectLang(deviceLocales) : settings.lang;
  const [me, setMe] = useState<Me | null>(null);
  const [storePremium, setStorePremium] = useState(false);
  const [progress, setProgress] = useState<Progress>(emptyProgress());
  const [offer, setOffer] = useState<Offer | null>(null);
  useEffect(() => { fetchOffer().then(setOffer); }, []);
  // The server decides (12-month Premium + 3-device limit). The store flag only covers the moment before /me loads.
  const premium = me ? !!me.premium : storePremium;
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const t = useCallback((k: Key) => translate(lang, k), [lang]);

  // Web: keep <html lang> in sync (screen readers, browser translation prompts, SEO).
  useEffect(() => { if (Platform.OS === "web" && typeof document !== "undefined") document.documentElement.lang = localeTag(lang); }, [lang]);
  // Setup finished: from now on "/" opens the app for this browser.
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined" && settings.onboarded) document.cookie = "app=1; path=/; max-age=31536000; samesite=lax; secure";
  }, [settings.onboarded]);

  // Web: enlarge the whole interface (text, buttons, spacing) in one step. Phones use the system text size.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const z = { m: 1, l: 1.15, xl: 1.3 }[settings.textSize ?? "m"];
    (document.documentElement.style as any).zoom = z === 1 ? "" : String(z);
  }, [settings.textSize]);

  const refreshMe = useCallback(async (): Promise<Me | null> => {
    if (demoMode) return null;
    const token = await auth.getIdToken();
    if (!token) { setMe(null); return null; }
    try {
      const src = getSrc(); // only used by the server the first time it sees this account
      const m = await api<Me>(`/me${src ? `?src=${encodeURIComponent(src)}` : ""}`, { auth: true });
      setMe(m);
      if (Platform.OS !== "web") { await initPurchases(m.sub); setStorePremium(await storeHasPremium()); }
      return m;
    } catch { return null; }
  }, []);

  // Boot: settings → cached content → session → premium content + progress
  useEffect(() => {
    (async () => {
      let s = await load<Settings>("settings", { lang: "auto", theme: "dark", themeV: 2 });
      // v2: the night look became the default. Move people still on the old "system" default to it, once.
      if (!s.themeV) { s = { ...s, theme: s.theme === "system" ? "dark" : s.theme, themeV: 2 }; save("settings", s); }
      if (Platform.OS === "web" && typeof window !== "undefined") {
        // Arriving from the landing page (/?app=1&lang=fr): adopt its language once, if the user hasn't chosen one.
        const q = new URLSearchParams(window.location.search).get("lang");
        if (s.lang === "auto" && (q === "en" || q === "fr")) { s = { ...s, lang: q }; save("settings", s); }
        captureFromUrl(); // ?src= (which channel) and ?code= (discount) from the link they opened
        // Returning app users go straight to the app instead of the landing page (see CloudFront function), but only
        // once they've finished setup: someone who just tried one test from the website still gets the website at "/".
        document.cookie = s.onboarded ? "app=1; path=/; max-age=31536000; samesite=lax; secure" : "app=; path=/; max-age=0; samesite=lax; secure";
      }
      setSettingsState(s);
      const local = await load<Progress | null>("progress", null);
      setContent(await cachedContent(false));
      const m = await refreshMe();
      // Signed in but not Premium (expired, refunded, over the device limit): the downloaded Premium content must not stay on the device.
      if (m && !m.premium) await clearPremiumContent();
      if (m?.premium) {
        setContent(await cachedContent(true));
        if (local) setProgress(local);
        api<{ attempts: Attempt[] } & Progress | null>("/me/progress", { auth: true })
          .then((remote) => { if (remote && (!local || remote.updatedAt > local.updatedAt)) { setProgress(remote); save("progress", remote); } })
          .catch(() => {});
      }
      setReady(true);
      const fresh = await refreshContent(!!m?.premium);
      if (fresh) setContent(fresh);
    })();
  }, [refreshMe]);

  // When premium turns on (purchase), pull the full bundle.
  useEffect(() => {
    if (!premium) return;
    refreshContent(true).then((c) => c && setContent(c));
  }, [premium]);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((prev) => { const next = { ...prev, ...patch }; save("settings", next); return next; });
  }, []);

  const persistProgress = useCallback((next: Progress) => {
    save("progress", next);
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => { api("/me/progress", { method: "PUT", body: next, auth: true }).catch(() => {}); }, 1500);
  }, []);

  // Study streak: any study activity today (a test, a lesson, flashcards, the daily question) keeps it going.
  const bumpStreak = useCallback(() => {
    setSettingsState((prev) => {
      const d = today();
      if (prev.streak?.last === d) return prev;
      const y = new Date(); y.setDate(y.getDate() - 1);
      const next = { ...prev, streak: { count: prev.streak?.last === today(y) ? prev.streak.count + 1 : 1, last: d } };
      save("settings", next);
      return next;
    });
  }, []);

  const recordAttempt = useCallback((a: Attempt) => {
    bumpStreak();
    if (!premium) return; // free tier: results are shown but never saved
    setProgress((prev) => {
      const stats = { ...prev.stats };
      for (const ans of a.answers) {
        const s = { ...(stats[ans.q] ?? { seen: 0, right: 0 }) };
        s.seen += 1;
        if (ans.ok) { s.right += 1; s.lastRightAt = a.at; } else s.lastWrongAt = a.at;
        stats[ans.q] = s;
      }
      const next: Progress = { ...prev, stats, attempts: [a, ...prev.attempts].slice(0, 200), updatedAt: new Date().toISOString() };
      persistProgress(next);
      return next;
    });
  }, [premium, persistProgress, bumpStreak]);

  const toggleLesson = useCallback((id: string) => {
    bumpStreak();
    if (!premium) return;
    setProgress((prev) => {
      const done = prev.lessonsDone.includes(id) ? prev.lessonsDone.filter((x) => x !== id) : [...prev.lessonsDone, id];
      const next = { ...prev, lessonsDone: done, updatedAt: new Date().toISOString() };
      persistProgress(next);
      return next;
    });
  }, [premium, persistProgress, bumpStreak]);

  const answerDaily = useCallback((qid: string, answer: number) => {
    setSettingsState((prev) => {
      const d = today();
      if (prev.daily?.date === d && prev.daily.answer !== undefined) return prev;
      const y = new Date(); y.setDate(y.getDate() - 1);
      const s = prev.streak;
      const streak = s?.last === d ? s : { count: s?.last === today(y) ? s.count + 1 : 1, last: d };
      const next = { ...prev, daily: { date: d, qid, answer }, streak };
      save("settings", next);
      return next;
    });
  }, []);

  const recordCard = useCallback((id: string, knew: boolean) => {
    bumpStreak();
    if (!premium) return;
    setProgress((prev) => {
      const cur = prev.cards?.[id]?.box ?? 0;
      const next: Progress = { ...prev, cards: { ...(prev.cards ?? {}), [id]: nextCard(cur, knew) }, updatedAt: new Date().toISOString() };
      persistProgress(next);
      return next;
    });
  }, [premium, persistProgress, bumpStreak]);

  const signIn = useCallback(async () => {
    const tokens = await auth.signIn(lang);
    if (!tokens) return false;
    await refreshMe();
    return true;
  }, [refreshMe, lang]);

  const signOut = useCallback(async () => {
    await auth.signOut();
    await logOutPurchases();
    await clearPremiumContent();
    await save("progress", null);
    setMe(null); setStorePremium(false); setProgress(emptyProgress());
    setContent(await cachedContent(false));
  }, []);

  const resetProgress = useCallback(() => {
    const next = { ...emptyProgress(), updatedAt: new Date().toISOString() };
    setProgress(next);
    persistProgress(next);
  }, [persistProgress]);

  const deleteAccount = useCallback(async () => {
    await api("/me", { method: "DELETE", auth: true }); // throws when it fails, so the screen can say so
    await signOut();
    // The personal parts of the device settings go too (the language and theme stay).
    setSettings({ testDate: undefined, province: undefined, daily: undefined, streak: undefined, reminderHour: undefined });
    await save("deviceId", null);
  }, [signOut, setSettings]);

  const value = useMemo<AppState>(() => ({
    ready, content, settings, lang, me, premium, progress, offer, t,
    setSettings, signIn, signOut, refreshMe, recordAttempt, toggleLesson, deleteAccount, resetProgress, answerDaily, recordCard,
  }), [ready, content, settings, lang, me, premium, progress, offer, t, setSettings, signIn, signOut, refreshMe, recordAttempt, toggleLesson, deleteAccount, resetProgress, answerDaily, recordCard]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
