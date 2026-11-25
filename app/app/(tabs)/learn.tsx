import { router } from "expo-router";
import { Linking, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Bar, Card, H1, LangToggle, P, Row, Screen } from "../../src/components/ui";
import { L } from "../../src/i18n";
import { useApp } from "../../src/store";
import { demoMode } from "../../src/config";
import { useColors, space } from "../../src/theme";

export default function Learn() {
  const { content, settings, premium, progress, t, lang, offer } = useApp();
  const c = useColors();
  const chapters = [...content.chapters].sort((a, b) => a.order - b.order);

  return (
    <Screen>
      <Row style={{ justifyContent: "space-between" }}><H1>{t("learn")}</H1><LangToggle /></Row>
      {!premium && <P sub>{t("learnFreeNote")}</P>}
      {chapters.map((ch) => {
        const lessons = content.lessons.filter((l) => l.chapter === ch.id).sort((a, b) => a.order - b.order);
        const done = lessons.filter((l) => progress.lessonsDone.includes(l.id)).length;
        return (
          <Card key={ch.id} style={{ gap: space(3) }}>
            <Row>
              <Text style={{ fontSize: 28 }}>{ch.icon ?? "📘"}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, color: c.sub, fontWeight: "600" }}>{t("chapterWord")} {ch.order}</Text>
                <Text style={{ fontSize: 18, fontWeight: "700", color: c.text }}>{L(ch.title, lang)}</Text>
              </View>
            </Row>
            {premium && lessons.length > 0 && <Bar value={done / lessons.length} tone={c.good} />}
            {lessons.map((l) => (
              <Card key={l.id} onPress={() => router.push(`/lesson/${l.id}`)} accessibilityLabel={!premium && !l.free ? `${L(l.title, lang)}, ${t("premium")}` : L(l.title, lang)}
                style={{ backgroundColor: c.bg, padding: space(3) }}>
                <Row>
                  <Text style={{ color: progress.lessonsDone.includes(l.id) ? c.good : c.sub }}>{progress.lessonsDone.includes(l.id) ? "✓" : "○"}</Text>
                  <Text style={{ flex: 1, fontSize: 16, color: c.text }}>{L(l.title, lang)}</Text>
                  {!premium && !l.free && <Ionicons name="lock-closed-outline" size={18} color={c.sub} />}
                  {!premium && l.free && <Badge text={t("free")} tone="good" />}
                </Row>
              </Card>
            ))}
            {!premium && lessons.length === 0 && <Badge text={`🔒 ${t("locked")}`} />}
          </Card>
        );
      })}
      <Card onPress={() => router.push("/glossary")}><Row><Text style={{ fontSize: 22 }}>🔤</Text><Text style={{ fontSize: 17, fontWeight: "600", color: c.text, flex: 1 }}>{t("glossary")}</Text><Text style={{ color: c.brand }}>›</Text></Row></Card>
      <Card onPress={() => router.push(premium ? "/flashcards" : "/premium")}><Row><Text style={{ fontSize: 22 }}>🃏</Text><Text style={{ fontSize: 17, fontWeight: "600", color: c.text, flex: 1 }}>{t("flashcards")}</Text>{premium ? <Text style={{ color: c.brand }}>›</Text> : <Badge text="🔒" />}</Row></Card>
      {!demoMode && offer?.coach && <Card onPress={() => router.push("/coach")}><Row><Text style={{ fontSize: 22 }}>💬</Text><View style={{ flex: 1 }}><Text style={{ fontSize: 17, fontWeight: "600", color: c.text }}>{t("coach")}</Text><P sub style={{ fontSize: 13 }}>{t("coachIntro")}</P></View><Text style={{ color: c.brand }}>›</Text></Row></Card>}
      <Card onPress={() => router.push("/whoswho")}><Row><Text style={{ fontSize: 22 }}>🏛️</Text><Text style={{ fontSize: 17, fontWeight: "600", color: c.text, flex: 1 }}>{t("whosWho")}</Text><Text style={{ color: c.brand }}>›</Text></Row></Card>
      <P sub style={{ fontSize: 13 }} >
        <Text onPress={() => Linking.openURL(lang === "fr" ? "https://www.canada.ca/fr/immigration-refugies-citoyennete/organisation/publications-guides/decouvrir-canada.html" : "https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/discover-canada.html")} style={{ color: c.brand, textDecorationLine: "underline" }}>{t("officialGuide")} ↗</Text>
      </P>
    </Screen>
  );
}
