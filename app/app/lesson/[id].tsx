import { router, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { Badge, Button, Card, H1, Markdown, P, Row, Screen } from "../../src/components/ui";
import { L, localeTag } from "../../src/i18n";
import { useApp } from "../../src/store";
import { space, useColors } from "../../src/theme";
import { goBack } from "../../src/lib/nav";


export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { content, settings, premium, progress, toggleLesson, t, lang, me, offer } = useApp();
  const c = useColors();
  const [speaking, setSpeaking] = useState(false);
  const lesson = content.lessons.find((l) => l.id === id);
  useEffect(() => () => { Speech.stop(); }, []);

  if (!lesson) return <Screen><H1>404</H1><Button title={t("backHome")} onPress={() => goBack("/learn")} /></Screen>;
  // Locked (free tier): show the opening of the lesson, then the offer, instead of a bare paywall.
  if ((!premium && !lesson.free) || lesson.locked) {
    const trialN = me ? me.trialDays ?? 0 : offer?.trialDays ?? 0;
    const pv = L(lesson.preview, lang);
    return (
      <Screen>
        <Pressable onPress={() => goBack("/learn")} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back"><Text style={{ fontSize: 26, color: c.brand }}>‹</Text></Pressable>
        <H1>{L(lesson.title, lang)}</H1>
        {!!pv && <><P sub>{t("lessonPreviewNote")}</P><Markdown text={pv} /></>}
        <Card style={{ borderColor: c.brand, borderWidth: 1.5, gap: space(3) }}>
          <Badge text={t("premium")} />
          <P>{t("lessonPremium").replace("{l}", String(content.counts?.lessons ?? content.lessons.length)).replace("{q}", String(content.counts?.questions ?? content.questions.length))}</P>
          <Button title={trialN > 0 ? `🎁 ${t("trialCta").replace("{n}", String(trialN))}` : t("seePremium")} onPress={() => router.push("/premium")} />
        </Card>
        <Button kind="secondary" title={t("practiceChapter")} onPress={() => router.push({ pathname: "/quiz", params: { mode: "chapter", chapter: lesson.chapter } })} />
      </Screen>
    );
  }

  const body = L(lesson.body, lang);
  const done = progress.lessonsDone.includes(lesson.id);

  function listen() {
    if (speaking) { Speech.stop(); setSpeaking(false); return; }
    const plain = body.replace(/\*\*/g, "").replace(/^- /gm, "");
    setSpeaking(true);
    Speech.speak(plain, { language: localeTag(lang), rate: 0.95, onDone: () => setSpeaking(false), onStopped: () => setSpeaking(false), onError: () => setSpeaking(false) });
  }

  return (
    <Screen>
      <Row style={{ justifyContent: "space-between" }}>
        <Pressable onPress={() => goBack("/learn")} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back"><Text style={{ fontSize: 26, color: c.brand }}>‹</Text></Pressable>
        <Pressable onPress={listen} accessibilityRole="button" style={{ backgroundColor: c.good, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>{speaking ? `■ ${t("stop")}` : `🔊 ${t("listen")}`}</Text>
        </Pressable>
      </Row>
      <H1>{L(lesson.title, lang)}</H1>
      <Markdown text={body} />
      {premium && <Button kind={done ? "secondary" : "primary"} title={done ? `✓ ${t("done")}` : t("markDone")} onPress={() => toggleLesson(lesson.id)} />}
      <Button kind="secondary" title={t("practiceChapter")}
        onPress={() => router.push({ pathname: "/quiz", params: { mode: "chapter", chapter: lesson.chapter } })} />
    </Screen>
  );
}
