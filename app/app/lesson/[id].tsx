import { Redirect, router, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { Button, H1, Markdown, Row, Screen } from "../../src/components/ui";
import { L } from "../../src/i18n";
import { useApp } from "../../src/store";
import { useColors } from "../../src/theme";

const voiceLang = { en: "en-CA", fr: "fr-CA", uk: "uk-UA" } as const;

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { content, settings, premium, progress, toggleLesson, t } = useApp();
  const c = useColors();
  const [speaking, setSpeaking] = useState(false);
  const lesson = content.lessons.find((l) => l.id === id);
  useEffect(() => () => { Speech.stop(); }, []);

  if (!lesson) return <Screen><H1>404</H1><Button title={t("backHome")} onPress={() => router.back()} /></Screen>;
  if ((!premium && !lesson.free) || lesson.locked) return <Redirect href="/premium" />;

  const body = L(lesson.body, settings.lang);
  const done = progress.lessonsDone.includes(lesson.id);

  function listen() {
    if (speaking) { Speech.stop(); setSpeaking(false); return; }
    const plain = body.replace(/\*\*/g, "").replace(/^- /gm, "");
    setSpeaking(true);
    Speech.speak(plain, { language: voiceLang[settings.lang], rate: 0.95, onDone: () => setSpeaking(false), onStopped: () => setSpeaking(false), onError: () => setSpeaking(false) });
  }

  return (
    <Screen>
      <Row style={{ justifyContent: "space-between" }}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back"><Text style={{ fontSize: 26, color: c.brand }}>‹</Text></Pressable>
        <Pressable onPress={listen} accessibilityRole="button" style={{ backgroundColor: c.good, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>{speaking ? `■ ${t("stop")}` : `🔊 ${t("listen")}`}</Text>
        </Pressable>
      </Row>
      <H1>{L(lesson.title, settings.lang)}</H1>
      <Markdown text={body} />
      {premium && <Button kind={done ? "secondary" : "primary"} title={done ? `✓ ${t("done")}` : t("markDone")} onPress={() => toggleLesson(lesson.id)} />}
      <Button kind="secondary" title={t("practiceChapter")}
        onPress={() => router.push(premium ? { pathname: "/quiz", params: { mode: "chapter", chapter: lesson.chapter } } : "/premium")} />
    </Screen>
  );
}
