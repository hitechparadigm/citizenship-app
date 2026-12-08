import { router } from "expo-router";
import { useEffect, type ReactNode } from "react";
import { Linking, Pressable, Text, View, useWindowDimensions } from "react-native";
import { gradientStyle } from "../../src/theme";
import { quizUrl } from "../../src/lib/share";
import { Badge, Button, Card, H2, LangToggle, P, Row, SaleBanner, Screen } from "../../src/components/ui";
import { StoryCard } from "../../src/components/story";
import { ChaptersCard, CountdownCard, ExamCard, MilestonesCard, ProvinceCard, ReadinessCard, StudyNextCard, greetingKey } from "../../src/components/dashboard";
import { L } from "../../src/i18n";
import { SMART_MIN_ANSWERS, answeredCount, chapterMastery, dailyQuestion, readiness, today, weakChapters } from "../../src/lib/quiz";
import { useApp } from "../../src/store";
import { demoMode } from "../../src/config";
import { useColors, radius, space } from "../../src/theme";

/** Question of the day — free for everyone, one per day, with a streak. */
function DailyCard() {
  const { content, settings, answerDaily, lang, t } = useApp();
  const c = useColors();
  const q = dailyQuestion(content);
  if (!q) return null;
  const d = settings.daily;
  const answer = d && d.date === today() && d.qid === q.id ? d.answer : undefined;
  const done = answer !== undefined;
  const streak = settings.streak && settings.streak.last >= today(new Date(Date.now() - 86_400_000)) ? settings.streak.count : 0;
  return (
    <Card style={{ gap: space(3) }}>
      <Row style={{ justifyContent: "space-between" }}>
        <H2>☀️ {t("qotd")}</H2>
        {streak > 0 && <Badge tone="gold" text={`🔥 ${streak} ${streak === 1 ? t("streak1") : t("streak")}`} />}
      </Row>
      <P style={{ fontWeight: "700", fontSize: 17 }}>{L(q.prompt, lang)}</P>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("answerOptions")} style={{ gap: space(2) }}>
        {q.options.map((o, k) => {
          const right = k === q.correct, mine = k === answer;
          const border = done && right ? c.good : done && mine ? c.bad : c.border;
          const bg = done && right ? c.goodSoft : done && mine ? c.badSoft : c.bg;
          return (
            <Pressable key={k} disabled={done} accessibilityRole="radio" accessibilityState={{ checked: mine, disabled: done }} onPress={() => answerDaily(q.id, k)}
              style={({ pressed }) => ({ flexDirection: "row", gap: space(2), alignItems: "center", padding: space(3), borderRadius: radius.sm, borderWidth: 1.5, borderColor: border, backgroundColor: bg, opacity: pressed ? 0.85 : 1 })}>
              <Text style={{ fontWeight: "800", color: done && right ? c.good : done && mine ? c.bad : c.sub, width: 18 }}>{done && right ? "✓" : done && mine ? "✗" : "ABCD"[k]}</Text>
              <Text style={{ flex: 1, color: c.text, fontSize: 16 }}>{L(o, lang)}</Text>
            </Pressable>
          );
        })}
      </View>
      {done && (
        <>
          {q.explanation && <P sub style={{ fontSize: 15 }}>{L(q.explanation, lang)}</P>}
          <StoryCard q={q} />
          <P sub style={{ fontSize: 13 }}>{t("comeBack")}</P>
        </>
      )}
    </Card>
  );
}

/** Free users: the next thing to do — a free practice test — as the main card on Home. */
function FreeHero({ style }: { style?: object }) {
  const { t, content, settings, lang } = useApp();
  const c = useColors();
  const tests = content.freeTests;
  if (!tests.length) return null;
  const best = settings.freeBest ?? {};
  const taken = tests.filter((ft) => best[ft.id] !== undefined);
  const next = tests.find((ft) => best[ft.id] === undefined);
  const top = taken.length ? Math.max(...taken.map((ft) => best[ft.id])) : 0;
  const retake = [...taken].sort((a, b) => best[a.id] - best[b.id])[0];
  const target = next ?? retake;
  const title = !taken.length ? t("heroFirst") : next ? t("heroBest").replace("{s}", String(top)) : t("heroAllDone").replace("{s}", String(top));
  const sub = !taken.length ? t("heroFirstSub") : next ? t("heroNext").replace("{t}", L(next.title, lang)) : t("heroRetake").replace("{t}", L(retake.title, lang));
  return (
    <View style={{ backgroundColor: c.brand, ...gradientStyle(), borderRadius: radius.md, padding: space(5), gap: space(3), ...style }}>
      <Text style={{ color: c.onBrand, fontSize: 24, fontWeight: "900", lineHeight: 30 }}>{title}</Text>
      <Text style={{ color: c.onBrand, fontSize: 16, lineHeight: 22, opacity: 0.95 }}>{sub}</Text>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/quiz", params: { mode: "free", id: target.id } })}
        style={(st) => { const { pressed, hovered } = st as { pressed: boolean; hovered?: boolean }; return { alignSelf: "flex-start", backgroundColor: "#fff", borderRadius: 999, paddingHorizontal: 22, paddingVertical: 12, minHeight: 48, justifyContent: "center", opacity: pressed ? 0.85 : 1, ...(hovered && !pressed ? { shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, transform: [{ translateY: -1 }] } : {}) }; }}>
        <Text style={{ color: c.brand, fontWeight: "900", fontSize: 17 }}>{t("startW")} ›</Text>
      </Pressable>
    </View>
  );
}

/** Free users: the test date as a plain card (the countdown is free; the daily plan is Premium). */
function TestDateCard({ style }: { style?: object }) {
  const { t, settings } = useApp();
  const c = useColors();
  const days = settings.testDate ? Math.ceil((new Date(settings.testDate + "T12:00:00").getTime() - Date.now()) / 86_400_000) : null;
  const has = days !== null && days >= 0;
  return (
    <Card onPress={() => router.push("/settings")} style={{ gap: space(1), ...style }}>
      <Text style={{ fontSize: 22 }}>📅</Text>
      <Text style={{ fontSize: 17, fontWeight: "800", color: c.text }}>{has ? t("testInDays").replace("{n}", String(days)) : t("dateQ")}</Text>
      <P sub style={{ fontSize: 14 }}>{has ? t("changeDate") : t("dateQSub")}</P>
    </Card>
  );
}

export default function Home() {
  const { t, content, settings, premium, progress, lang, ready, me, offer } = useApp();
  // Free trial: offered to signed-in accounts that can still start one, and (as a hint) to visitors who aren't signed in.
  const trialN = me ? me.trialDays ?? 0 : offer?.trialDays ?? 0;
  const c = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  useEffect(() => { if (ready && !settings.onboarded) router.replace("/onboarding"); }, [ready, settings.onboarded]);

  const total = content.counts?.questions ?? content.questions.length;
  const streak = settings.streak && settings.streak.last >= today(new Date(Date.now() - 86_400_000)) ? settings.streak.count : 0;
  const fl = wide ? { flex: 1 } : undefined; // cards fill their grid cell on wide screens only
  const pair = (a: ReactNode, b: ReactNode, ratio: [number, number] = [1, 1]) => wide
    ? <Row style={{ alignItems: "stretch", gap: space(4) }}><View style={{ flex: ratio[0] }}>{a}</View><View style={{ flex: ratio[1], gap: space(4) }}>{b}</View></Row>
    : <>{a}{b}</>;

  return (
    <Screen maxWidth={wide ? 1100 : 720}>
      <Row style={{ justifyContent: "space-between", flexWrap: "wrap", gap: space(2) }}>
        <View style={{ flexShrink: 1 }}>
          {!wide && <Row style={{ gap: space(2), marginBottom: space(1) }}><Text style={{ fontSize: 22 }}>🍁</Text><Text style={{ fontSize: 17, fontWeight: "800", color: c.text }}>True North Pass</Text></Row>}
          <Text accessibilityRole="header" style={{ fontSize: wide ? 30 : 26, fontWeight: "900", color: c.text, letterSpacing: -0.5 }}>{t(greetingKey())}</Text>
          {!premium && <P sub style={{ fontSize: 16, lineHeight: 22, marginTop: space(1), maxWidth: 560 }}>{t("homeTagline")}</P>}
        </View>
        <Row style={{ gap: space(2) }}>
          {streak > 0 && <View style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: c.goldSoft }}><Text style={{ color: c.gold, fontWeight: "800" }}>🔥 {streak} {t("dayStreak")}</Text></View>}
          {!wide && !me && !demoMode && (
            <Pressable accessibilityRole="button" onPress={() => router.push("/signin")} style={{ paddingHorizontal: 14, paddingVertical: 8, minHeight: 40, justifyContent: "center", borderRadius: 999, borderWidth: 1.5, borderColor: c.border }}>
              <Text style={{ color: c.text, fontWeight: "700" }}>{t("signIn")}</Text>
            </Pressable>
          )}
          {!wide && <LangToggle />}
        </Row>
      </Row>

      {me?.deviceLimit && (
        <Card onPress={() => router.push("/devices")} style={{ borderColor: c.brand, borderWidth: 2, gap: space(1) }}>
          <P style={{ fontWeight: "800" }}>📱 {t("deviceLimitTitle")}</P>
          <P sub>{t("deviceLimitMsg")}</P>
        </Card>
      )}
      {!me?.deviceLimit && !premium && <SaleBanner onPress={() => router.push("/premium")} />}

      {premium ? (
        <>
          {pair(<ReadinessCard style={fl} />, <CountdownCard style={fl} />, [2, 1])}
          {pair(<StudyNextCard style={fl} />, <ExamCard style={fl} />)}
          {wide
            ? pair(<ChaptersCard />, <><DailyCard /><MilestonesCard /></>, [2, 1])
            : <><ChaptersCard limit={5} /><MilestonesCard /><DailyCard /></>}
        </>
      ) : (
        <>
          {pair(<FreeHero style={fl} />, <TestDateCard style={fl} />, [2, 1])}
          <DailyCard />
        </>
      )}

      {!premium && <View style={{ gap: space(2) }}>
        <H2>{t("freeTests")}</H2>
        <P sub>{t("freeNote")}</P>
      </View>}
      {!premium && content.freeTests.map((ft, i) => (
        <Card key={ft.id} onPress={() => router.push({ pathname: "/quiz", params: { mode: "free", id: ft.id } })} accessibilityLabel={L(ft.title, lang)}>
          <Row>
            <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: c.brandSoft, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: c.brand, fontSize: 20, fontWeight: "800" }}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>{L(ft.title, lang)}</Text>
              <P sub style={{ fontSize: 14 }}>{ft.questionIds.length} {t("questionsWord")}{settings.freeBest?.[ft.id] !== undefined ? ` · ${t("bestW")} ${settings.freeBest[ft.id]}/${ft.questionIds.length}` : ""}</P>
            </View>
            <Text style={{ color: c.brand, fontSize: 22 }}>›</Text>
          </Row>
        </Card>
      ))}

      <Card onPress={() => Linking.openURL(quizUrl(lang))} accessibilityLabel={t("quizCardTitle")}>
        <Row>
          <Text style={{ fontSize: 26 }}>🫎</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>{t("quizCardTitle")}</Text>
            <P sub style={{ fontSize: 14 }}>{t("quizCardSub")}</P>
          </View>
          <Text style={{ color: c.brand, fontSize: 22 }}>›</Text>
        </Row>
      </Card>

      <ProvinceCard />

      <Card onPress={() => router.push("/whoswho")}>
        <Row>
          <Text style={{ fontSize: 24 }}>🏛️</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>{t("whosWho")}</Text>
            <P sub style={{ fontSize: 14 }}>{t("federal")} · {t("yourProvince")}</P>
          </View>
          <Text style={{ color: c.brand, fontSize: 22 }}>›</Text>
        </Row>
      </Card>

      {!premium && (
        <Card style={{ borderColor: c.brand, borderWidth: 1.5, gap: space(3) }}>
          <Badge text={t("premium")} />
          <H2>{t("morePremium")}</H2>
          <View style={{ gap: space(1.5) }}>
            {[
              `${total} ${t("fQuestions")}`, `🎯 ${t("retryMistakes")}`,
              `${content.counts?.lessons ?? content.lessons.length} ${t("fLessons")}`,
              t("fExam"), `🧠 ${t("smartTest")}`, `🃏 ${t("flashcards")}`, `📜 ${t("fStories")}`, t("fProgress"),
            ].map((x) => <P key={x}>✓ {x}</P>)}
          </View>
          <Button title={trialN > 0 ? `🎁 ${t("trialCta").replace("{n}", String(trialN))}` : t("seePremium")} onPress={() => router.push("/premium")} />
        </Card>
      )}

      <P sub style={{ fontSize: 13, textAlign: "center" }}>{t("disclaimer")}</P>
    </Screen>
  );
}
