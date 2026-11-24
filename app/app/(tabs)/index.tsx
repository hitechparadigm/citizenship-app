import { router } from "expo-router";
import { useEffect, type ReactNode } from "react";
import { Linking, Pressable, Text, View, useWindowDimensions } from "react-native";
import { quizUrl } from "../../src/lib/share";
import { Badge, Button, Card, H2, LangToggle, P, Row, SaleBanner, Screen } from "../../src/components/ui";
import { StoryCard } from "../../src/components/story";
import { ChaptersCard, CountdownCard, ExamCard, MilestonesCard, ReadinessCard, StudyNextCard, greetingKey } from "../../src/components/dashboard";
import { L } from "../../src/i18n";
import { SMART_MIN_ANSWERS, answeredCount, chapterMastery, dailyQuestion, readiness, today, weakChapters } from "../../src/lib/quiz";
import { useApp } from "../../src/store";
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
      <View style={{ gap: space(2) }}>
        {q.options.map((o, k) => {
          const right = k === q.correct, mine = k === answer;
          const border = done && right ? c.good : done && mine ? c.bad : c.border;
          const bg = done && right ? c.goodSoft : done && mine ? c.badSoft : c.bg;
          return (
            <Pressable key={k} disabled={done} accessibilityRole="radio" accessibilityState={{ selected: mine, disabled: done }} onPress={() => answerDaily(q.id, k)}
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

export default function Home() {
  const { t, content, settings, premium, progress, lang, ready, me } = useApp();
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
        </View>
        <Row style={{ gap: space(2) }}>
          {streak > 0 && <View style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: c.goldSoft }}><Text style={{ color: c.gold, fontWeight: "800" }}>🔥 {streak} {t("dayStreak")}</Text></View>}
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
          {pair(
            <Card style={{ gap: space(2), ...fl }}>
              <H2>{t("readiness")}</H2>
              <P sub>{t("trackTeaser")}</P>
              <Button title={t("unlock")} onPress={() => router.push("/premium")} style={{ alignSelf: "flex-start" }} />
            </Card>,
            <CountdownCard style={fl} />, [2, 1])}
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
              <P sub style={{ fontSize: 14 }}>{ft.questionIds.length} {t("questionsWord")}</P>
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
          <H2>{t("unlock")}</H2>
          <View style={{ gap: space(1.5) }}>
            {[
              `${total} ${t("fQuestions")}`, `🎯 ${t("retryMistakes")}`,
              `${content.counts?.lessons ?? content.lessons.length} ${t("fLessons")}`,
              t("fExam"), `🧠 ${t("smartTest")}`, `🃏 ${t("flashcards")}`, `📜 ${t("fStories")}`, t("fProgress"),
            ].map((x) => <P key={x}>✓ {x}</P>)}
          </View>
          <Button title={t("unlock")} onPress={() => router.push("/premium")} />
        </Card>
      )}

      <P sub style={{ fontSize: 13, textAlign: "center" }}>{t("disclaimer")}</P>
    </Screen>
  );
}
