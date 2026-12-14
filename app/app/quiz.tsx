import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Linking, Platform, Pressable, Text, View } from "react-native";
import { copyText, facebookShare, passedImage, passedUrl, shareLink, telegramShare, whatsappShare, xShare } from "../src/lib/share";
import { Badge, Bar, Button, Card, H1, H2, P, Ring, Row, Screen } from "../src/components/ui";
import { StoryCard, StoryLocked } from "../src/components/story";
import { TEST, demoMode } from "../src/config";
import { L } from "../src/i18n";
import { SMART_MIN_ANSWERS, answeredCount, buildQuiz, optionOrder } from "../src/lib/quiz";
import { useApp } from "../src/store";
import { useColors, radius, space } from "../src/theme";
import type { QuizMode } from "../src/types";
import { goBack } from "../src/lib/nav";

// Modes free users can open: the 3 free tests and the short chapter quizzes (built from the free questions they have).
const FREE_MODES: QuizMode[] = ["free", "chapter", "retry", "province"];

/** A fresh quiz per set of params (e.g. "Review my mistakes" replaces a finished test with a new one). */
export default function QuizRoute() {
  const { mode = "free", id, chapter } = useLocalSearchParams<{ mode?: QuizMode; id?: string; chapter?: string }>();
  return <Quiz key={`${mode}|${id ?? ""}|${chapter ?? ""}`} mode={mode} id={id} chapter={chapter} />;
}

function Quiz({ mode, id, chapter }: { mode: QuizMode; id?: string; chapter?: string }) {
  const { content, progress, premium, lang, t, recordAttempt, offer, settings, setSettings, me } = useApp();
  const c = useColors();

  const locked = !FREE_MODES.includes(mode) && !premium;
  const exam = mode === "mock";   // real-test rules: timer on, answers revealed at the end
  const questions = useMemo(
    () => (locked ? [] : buildQuiz(content, mode, id ?? chapter, progress, settings.province)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, id, chapter],
  );
  const orders = useMemo(() => questions.map(optionOrder), [questions]);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [copied, setCopied] = useState(false);
  // Stories opened in this test (question index → shown). Free users get `freeStories` per test.
  const [stories, setStories] = useState<Set<number>>(new Set());
  const startedAt = useRef(Date.now());
  const [now, setNow] = useState(Date.now());

  const storyLimit = premium ? -1 : offer?.freeStories ?? 4;
  const canOpenStory = (k: number) => stories.has(k) || storyLimit < 0 || stories.size < storyLimit;
  const openStory = (k: number) => { if (canOpenStory(k)) setStories((s) => new Set(s).add(k)); };

  // Finishing a test is an in-place state change, not a page navigation, so nothing else moves focus or
  // announces the result. Move focus to the score summary (it doubles as the aria-live region below) so a
  // screen-reader user hears it as soon as the test ends, not only if they go looking for it.
  const resultRef = useRef<any>(null);
  useEffect(() => {
    if (done && Platform.OS === "web") resultRef.current?.focus?.();
  }, [done]);

  useEffect(() => {
    if (!exam || done) return;
    const h = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(h);
  }, [exam, done]);
  const left = Math.max(0, TEST.minutes * 60 - Math.floor((now - startedAt.current) / 1000));
  useEffect(() => { if (exam && left === 0 && !done) finish(); }); // time's up

  if (locked) {
    return <Screen><H1>{t("premium")}</H1><P>{t("progressLockedDesc")}</P><Button title={t("unlock")} onPress={() => router.replace("/premium")} /></Screen>;
  }
  if (mode === "smart" && answeredCount(progress) < SMART_MIN_ANSWERS) {
    return <Screen><H2>🧠 {t("smartTest")}</H2><P>{t("notEnoughData")}</P><Button title={t("mockTest")} onPress={() => router.replace({ pathname: "/quiz", params: { mode: "mock" } })} /><Button kind="secondary" title={t("backHome")} onPress={() => goBack()} /></Screen>;
  }
  if (!questions.length) {
    return <Screen><H2>✓</H2><P>{mode === "mistakes" ? t("noMistakes") : t("noQuestions")}</P><Button title={t("backHome")} onPress={() => goBack()} /></Screen>;
  }

  const q = questions[i];
  const picked = answers[i];
  const score = answers.filter((a, k) => a === questions[k].correct).length;

  function choose(orig: number) {
    if (!exam && revealed) return;
    setAnswers((prev) => { const n = [...prev]; n[i] = orig; return n; });
    if (!exam) {
      setRevealed(true);
      if (orig !== q.correct && q.story) openStory(i); // a wrong answer opens its story automatically
    }
  }

  function next() {
    setRevealed(false);
    if (i < questions.length - 1) setI(i + 1); else finish();
  }

  function finish() {
    if (done) return;
    setDone(true);
    recordAttempt({
      id: String(Date.now()), mode, at: new Date().toISOString(), score, total: questions.length,
      seconds: Math.round((Date.now() - startedAt.current) / 1000),
      answers: questions.map((qq, k) => ({ q: qq.id, a: answers[k] ?? -1, ok: answers[k] === qq.correct })),
    });
    // Free tests: keep the best score on the device so Home can suggest the next step.
    if (mode === "free" && id) setSettings({ freeBest: { ...(settings.freeBest ?? {}), [id]: Math.max(settings.freeBest?.[id] ?? 0, score) } });
  }

  function exit() {
    if (done) return goBack();
    const go = () => goBack();
    if (Platform.OS === "web") { if (window.confirm(`${t("exitQuiz")}\n${t("exitQuizMsg")}`)) go(); }
    else Alert.alert(t("exitQuiz"), t("exitQuizMsg"), [{ text: t("cancel"), style: "cancel" }, { text: "OK", style: "destructive", onPress: go }]);
  }

  /** Story slot under an answer: the story, a "read the story" button (right answers), or the Premium teaser. */
  const storySlot = (k: number, wrong: boolean) => {
    const qq = questions[k];
    if (!qq.story) return null;
    if (stories.has(k)) return <StoryCard q={qq} />;
    if (!canOpenStory(k)) return wrong ? <StoryLocked /> : null;
    return <Button kind="ghost" title={`📜 ${t("readStory")}`} onPress={() => openStory(k)} />;
  };

  // ── Results ───────────────────────────────────────────
  if (done) {
    const pct = Math.round((score / questions.length) * 100);
    const passed = questions.length === TEST.questions ? score >= TEST.passMark : pct >= 75;
    return (
      <Screen>
        <View ref={resultRef} tabIndex={-1} accessibilityLiveRegion="polite" style={{ alignItems: "center", gap: space(3), paddingTop: space(4) }}>
          <Ring pct={pct} size={140} label={`${score}/${questions.length}`} />
          <H1 style={{ textAlign: "center" }}>{passed ? `🎉 ${t("passed")}` : t("failed")}</H1>
          <P sub style={{ textAlign: "center" }}>{t("needed")}</P>
        </View>
        {passed && questions.length === TEST.questions && (
          <Card style={{ gap: space(2), alignItems: "center" }}>
            <P style={{ textAlign: "center" }}>{t("shareInvite")}</P>
            <Row style={{ flexWrap: "wrap", justifyContent: "center" }}>
              <Button title={t("shareResult")} onPress={() => shareLink(passedUrl(lang, score), t("sharePassed").replace("{n}", String(score)))} />
            </Row>
            <Row style={{ flexWrap: "wrap", justifyContent: "center" }}>
              {[
                ["Facebook", facebookShare(passedUrl(lang, score))],
                ["WhatsApp", whatsappShare(passedUrl(lang, score), t("sharePassed").replace("{n}", String(score)))],
                ["Telegram", telegramShare(passedUrl(lang, score), t("sharePassed").replace("{n}", String(score)))],
                ["X", xShare(passedUrl(lang, score), t("sharePassed").replace("{n}", String(score)))],
              ].map(([name, href]) => <Button key={name} kind="secondary" title={name} onPress={() => Linking.openURL(href)} />)}
              <Button kind="secondary" title={copied ? t("linkCopied") : t("copyLink")} onPress={async () => { if (Platform.OS === "web") setCopied(await copyText(`${t("sharePassed").replace("{n}", String(score))} ${passedUrl(lang, score)}`)); else shareLink(passedUrl(lang, score), t("sharePassed").replace("{n}", String(score))); }} />
              <Button kind="secondary" title={t("saveImage")} onPress={() => Linking.openURL(passedImage(lang, score))} />
            </Row>
            <P sub style={{ fontSize: 13, textAlign: "center" }}>{t("saveImageHint")}</P>
            <P sub style={{ fontSize: 13, textAlign: "center" }}>{t("sharePrivacy")}</P>
          </Card>
        )}
        {(() => {
          // Retry the questions just missed: free users get `freeMistakes` of them, Premium gets all.
          const missed = questions.filter((qq, k) => answers[k] !== qq.correct).map((qq) => qq.id);
          const limit = premium ? missed.length : Math.min(missed.length, offer?.freeMistakes ?? 5);
          if (!missed.length || limit <= 0) return null;
          return (
            <Card style={{ gap: space(2) }}>
              {offer?.coach && !demoMode && (
                <>
                  <Button title={`💬 ${(missed.length === 1 ? t("coachExplain1") : t("coachExplain").replace("{n}", String(Math.min(missed.length, 10))))}`} onPress={() => router.push({ pathname: "/coach", params: { ids: missed.slice(0, 10).join(",") } })} />
                  <P sub style={{ fontSize: 13 }}>{me ? t("coachExplainNote") : t("coachExplainSignIn")}</P>
                </>
              )}
              <Button kind={offer?.coach && !demoMode ? "secondary" : "primary"} title={`🎯 ${t("retryMistakes")} (${limit})`} onPress={() => router.replace({ pathname: "/quiz", params: { mode: "retry", id: missed.slice(0, limit).join(",") } })} />
              {!premium && missed.length > 0 && <P sub style={{ fontSize: 13 }}>{t("retryFreeNote")} {limit} {t("retryFreeNote2")}</P>}
            </Card>
          );
        })()}
        {!premium && (() => {
          // Offer tied to what they just missed: the chapters, and how many Premium questions cover them.
          const missedCh = [...new Set(questions.filter((qq, k) => answers[k] !== qq.correct).map((qq) => qq.chapter))]
            .map((id) => content.chapters.find((ch) => ch.id === id)).filter(Boolean).slice(0, 3) as typeof content.chapters;
          const n = missedCh.reduce((sum, ch) => sum + (content.counts?.byChapter?.[ch.id] ?? 0), 0);
          const trialN = me ? me.trialDays ?? 0 : offer?.trialDays ?? 0;
          const text = missedCh.length && n ? t("resultsUpsell").replace("{ch}", missedCh.map((ch) => L(ch.title, lang)).join(", ")).replace("{n}", String(n)) : t("progressLockedDesc");
          return (
            <Card style={{ borderColor: c.brand, borderWidth: 1.5, gap: space(2) }}>
              <Badge text={t("premium")} />
              <P>{text}</P>
              <Button title={trialN > 0 ? `🎁 ${t("trialCta").replace("{n}", String(trialN))}` : t("seePremium")} onPress={() => router.push("/premium")} />
            </Card>
          );
        })()}
        <Button kind="secondary" title={showReview ? `▲ ${t("review")}` : `▼ ${t("review")}`} onPress={() => setShowReview(!showReview)} />
        {showReview && questions.map((qq, k) => {
          const ok = answers[k] === qq.correct;
          return (
            <Card key={qq.id} style={{ gap: space(2), borderLeftWidth: 4, borderLeftColor: ok ? c.good : c.bad }}>
              <P style={{ fontWeight: "700" }}>{k + 1}. {L(qq.prompt, lang)}</P>
              {!ok && answers[k] !== null && answers[k]! >= 0 && <P style={{ color: c.bad }}>✗ {L(qq.options[answers[k]!], lang)}</P>}
              <P style={{ color: c.good }}>✓ {L(qq.options[qq.correct], lang)}</P>
              {qq.explanation && <P sub style={{ fontSize: 14 }}>{L(qq.explanation, lang)}</P>}
              {storySlot(k, !ok)}
            </Card>
          );
        })}
        <Button title={t("backHome")} onPress={() => goBack()} />
      </Screen>
    );
  }

  // ── Question ──────────────────────────────────────────
  const mm = String(Math.floor(left / 60)).padStart(2, "0"), ss = String(left % 60).padStart(2, "0");
  const wrong = revealed && picked !== q.correct;
  // The main action is pinned to the bottom so it never scrolls away under the explanation and story.
  const footer = (
    <>
      <Row>
        {exam && i > 0 && <Button kind="secondary" title="‹" onPress={() => setI(i - 1)} style={{ width: 64 }} />}
        <Button style={{ flex: 1 }} disabled={picked === null && !exam} title={i === questions.length - 1 ? t("finish") : t("next")}
          onPress={() => (exam || revealed ? next() : undefined)} />
      </Row>
      {exam && <P sub style={{ textAlign: "center", fontSize: 13 }}>{answers.filter((a) => a !== null).length}/{questions.length} {t("answered")}</P>}
    </>
  );
  return (
    <Screen footer={footer}>
      <Row style={{ justifyContent: "space-between" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("close")} onPress={exit} hitSlop={12}><Text style={{ fontSize: 24, color: c.sub }}>✕</Text></Pressable>
        <Text style={{ color: c.sub, fontWeight: "600" }}>{t("question")} {i + 1} {t("of")} {questions.length}</Text>
        {exam ? <Text style={{ color: left < 300 ? c.bad : c.sub, fontWeight: "700", fontVariant: ["tabular-nums"] }}>⏱ {mm}:{ss}</Text> : <View style={{ width: 24 }} />}
      </Row>
      <Bar value={(i + 1) / questions.length} accessibilityLabel={t("testProgress")} />
      {mode === "free" && i === 0 && !revealed && <P sub style={{ fontSize: 13, textAlign: "center" }}>{t("practiceNote")}</P>}

      <H2 style={{ fontSize: 22, lineHeight: 30, marginTop: space(2) }}>{L(q.prompt, lang)}</H2>

      <View accessibilityRole="radiogroup" accessibilityLabel={t("answerOptions")} style={{ gap: space(3) }}>
        {orders[i].map((orig, k) => {
          const selected = picked === orig;
          const isRight = orig === q.correct;
          let bg = c.card, border = c.border, fg = c.text;
          if (selected) { bg = c.brandSoft; border = c.brand; }
          if (revealed && isRight) { bg = c.goodSoft; border = c.good; fg = c.text; }
          if (revealed && selected && !isRight) { bg = c.badSoft; border = c.bad; }
          return (
            <Pressable key={orig} accessibilityRole="radio" aria-checked={selected} aria-disabled={revealed} onPress={() => choose(orig)}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space(3), padding: space(4), minHeight: 60, borderRadius: radius.md, borderWidth: 2, borderColor: border, backgroundColor: bg, opacity: pressed ? 0.9 : 1 })}>
              <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: selected || (revealed && isRight) ? border : c.border, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontWeight: "800", color: revealed && isRight ? c.good : revealed && selected ? c.bad : selected ? c.brand : c.sub }}>{revealed && isRight ? "✓" : revealed && selected ? "✗" : "ABCD"[k]}</Text>
              </View>
              <Text style={{ flex: 1, fontSize: 17, lineHeight: 23, color: fg }}>{L(q.options[orig], lang)}</Text>
            </Pressable>
          );
        })}
      </View>

      {revealed && (
        <View style={{ gap: space(3) }} accessibilityLiveRegion="polite">
          <Card style={{ backgroundColor: wrong ? c.badSoft : c.goodSoft, borderColor: "transparent", gap: space(1) }}>
            <Text style={{ fontWeight: "800", color: wrong ? c.bad : c.good }}>
              {wrong ? `${t("incorrect")} — ${t("rightAnswer")}${lang === "fr" ? " : " : ": "}${L(q.options[q.correct], lang)}` : t("correct")}
            </Text>
            {q.explanation && <P>{L(q.explanation, lang)}</P>}
          </Card>
          {storySlot(i, wrong)}
          {wrong && !demoMode && offer?.coach && (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/coach", params: { questionId: q.id } })} style={{ alignSelf: "flex-start", paddingVertical: space(1) }}>
              <Text style={{ color: c.brand, fontWeight: "700" }}>💬 {t("askAboutThis")} ›</Text>
            </Pressable>
          )}
        </View>
      )}
    </Screen>
  );
}
