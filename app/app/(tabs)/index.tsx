import { router } from "expo-router";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { Badge, Button, Card, H2, LangToggle, P, Row, SaleBanner, Screen } from "../../src/components/ui";
import { StoryCard } from "../../src/components/story";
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
  useEffect(() => { if (ready && !settings.onboarded) router.replace("/onboarding"); }, [ready, settings.onboarded]);

  const days = settings.testDate ? Math.ceil((new Date(settings.testDate + "T12:00:00").getTime() - Date.now()) / 86_400_000) : null;
  const total = content.counts?.questions ?? content.questions.length;
  const ready_ = premium ? readiness(content, progress) : null;
  const weakest = premium && answeredCount(progress) > 0 ? content.chapters.find((ch) => ch.id === weakChapters(content, progress)[0]) : undefined;
  const weakLesson = weakest ? content.lessons.find((l) => l.chapter === weakest.id && !progress.lessonsDone.includes(l.id)) : undefined;
  const nextLesson = content.lessons.find((l) => !progress.lessonsDone.includes(l.id));
  const smartReady = answeredCount(progress) >= SMART_MIN_ANSWERS;

  return (
    <Screen>
      <View style={{ backgroundColor: c.brand, borderRadius: 24, padding: space(5), gap: space(2) }}>
        <Row style={{ justifyContent: "space-between" }}><Text style={{ color: c.onBrand, fontSize: 30 }}>🍁</Text><LangToggle onDark /></Row>
        <Text style={{ color: c.onBrand, fontSize: 24, fontWeight: "800" }}>{t("hello")}</Text>
        {days !== null && days >= 0 ? (
          <Text style={{ color: c.onBrand, fontSize: 16, opacity: 0.95 }}><Text style={{ fontWeight: "800", fontSize: 20 }}>{days}</Text> {t("daysLeft")}</Text>
        ) : (
          <Text onPress={() => router.push("/settings")} style={{ color: c.onBrand, fontSize: 15, textDecorationLine: "underline" }}>{t("setDate")} →</Text>
        )}
        {ready_ !== null && (
          <View style={{ gap: 6, marginTop: space(1) }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Text style={{ color: c.onBrand, fontSize: 15 }}>{t("readiness")}: <Text style={{ fontWeight: "800" }}>{ready_}%</Text></Text>
              <Text style={{ color: c.onBrand, fontSize: 12, opacity: 0.85 }}>{t("passLine")}</Text>
            </Row>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: ready_ }} style={{ height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.3)" }}>
              <View style={{ width: `${ready_}%`, height: "100%", borderRadius: 5, backgroundColor: c.onBrand }} />
              <View style={{ position: "absolute", left: "75%", top: -3, bottom: -3, width: 2, backgroundColor: c.onBrand }} />
            </View>
          </View>
        )}
      </View>

      {me?.deviceLimit && (
        <Card onPress={() => router.push("/devices")} style={{ borderColor: c.brand, borderWidth: 2, gap: space(1) }}>
          <P style={{ fontWeight: "800" }}>📱 {t("deviceLimitTitle")}</P>
          <P sub>{t("deviceLimitMsg")}</P>
        </Card>
      )}
      {!me?.deviceLimit && <SaleBanner onPress={() => router.push("/premium")} />}

      {premium && weakest && (
        <Card style={{ gap: space(2) }}>
          <P sub style={{ fontSize: 13, fontWeight: "700" }}>💡 {t("studyNext")}</P>
          <Row>
            <Text style={{ fontSize: 26 }}>{weakest.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontSize: 17, fontWeight: "700" }}>{L(weakest.title, lang)}</Text>
              <P sub style={{ fontSize: 13 }}>{t("weakChapter")} · {chapterMastery(content, progress, weakest.id).mastered}/{chapterMastery(content, progress, weakest.id).total}</P>
            </View>
          </Row>
          <Row>
            {weakLesson && <Button kind="secondary" style={{ flex: 1 }} title={`📖 ${t("readLesson")}`} onPress={() => router.push(`/lesson/${weakLesson.id}`)} />}
            <Button style={{ flex: 1 }} title={t("practiceChapter")} onPress={() => router.push({ pathname: "/quiz", params: { mode: "chapter", chapter: weakest.id } })} />
          </Row>
        </Card>
      )}

      {premium && (
        <Row style={{ gap: space(3), alignItems: "stretch" }}>
          <Card style={{ flex: 1 }} onPress={() => router.push({ pathname: "/quiz", params: { mode: "mock" } })}>
            <Text style={{ fontSize: 24 }}>⏱️</Text>
            <H2>{t("mockTest")}</H2>
            <P sub style={{ fontSize: 14 }}>20 · 45 min</P>
          </Card>
          {smartReady ? (
            <Card style={{ flex: 1 }} onPress={() => router.push({ pathname: "/quiz", params: { mode: "smart" } })}>
              <Text style={{ fontSize: 24 }}>🧠</Text>
              <H2>{t("smartTest")}</H2>
              <P sub style={{ fontSize: 14 }}>70 / 30</P>
            </Card>
          ) : nextLesson ? (
            <Card style={{ flex: 1 }} onPress={() => router.push(`/lesson/${nextLesson.id}`)}>
              <Text style={{ fontSize: 24 }}>📖</Text>
              <H2>{t("continue")}</H2>
              <P sub style={{ fontSize: 14 }}>{L(nextLesson.title, lang)}</P>
            </Card>
          ) : null}
        </Row>
      )}

      <DailyCard />

      <View style={{ gap: space(2) }}>
        <H2>{t("freeTests")}</H2>
        <P sub>{t("freeNote")}</P>
      </View>
      {content.freeTests.map((ft, i) => (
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

      <P sub style={{ fontSize: 12, textAlign: "center" }}>{t("disclaimer")}</P>
    </Screen>
  );
}
