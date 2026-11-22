import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { L } from "../i18n";
import { useSpeech } from "../lib/speech";
import { useApp } from "../store";
import { useColors, radius, space } from "../theme";
import type { Question } from "../types";
import { Button, P, Row } from "./ui";

/** The history behind an answer, written from Discover Canada / Découvrir le Canada. */
export function StoryCard({ q }: { q: Question }) {
  const { lang, t, premium, content } = useApp();
  const c = useColors();
  const { playing, toggle } = useSpeech(lang);
  const text = L(q.story, lang);
  if (!text) return null;
  const lesson = q.lesson ? content.lessons.find((l) => l.id === q.lesson) : undefined;
  const lessonOpen = !!lesson && (premium || (lesson.free && !lesson.locked));
  return (
    <View accessibilityRole="summary" style={{ backgroundColor: c.card, borderRadius: radius.md, borderLeftWidth: 4, borderLeftColor: c.gold, padding: space(4), gap: space(2) }}>
      <Row style={{ justifyContent: "space-between" }}>
        <Text style={{ fontWeight: "800", color: c.gold, fontSize: 15 }}>📜 {t("story")}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("listen")} hitSlop={10} onPress={() => toggle(q.id, text)}>
          <Text style={{ color: c.brand, fontWeight: "700" }}>{playing === q.id ? `■ ${t("stop")}` : `🔊 ${t("listen")}`}</Text>
        </Pressable>
      </Row>
      <P>{text}</P>
      {lesson && (
        <Pressable accessibilityRole="link" onPress={() => router.push(lessonOpen ? `/lesson/${lesson.id}` : "/premium")}>
          <Text style={{ color: c.brand, fontWeight: "700" }}>{lessonOpen ? "" : "🔒 "}{t("readLesson")}{lang === "fr" ? " : " : ": "}{L(lesson.title, lang)} ›</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Shown instead of the story once a free user has used this test's free stories. */
export function StoryLocked() {
  const { t } = useApp();
  const c = useColors();
  return (
    <View style={{ backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.gold, padding: space(4), gap: space(2) }}>
      <Text style={{ fontWeight: "800", color: c.gold, fontSize: 15 }}>📜 {t("storyLocked")}</Text>
      <P sub style={{ fontSize: 15 }}>{t("storyLockedDesc")}</P>
      <Button kind="secondary" title={t("unlock")} onPress={() => router.push("/premium")} />
    </View>
  );
}
