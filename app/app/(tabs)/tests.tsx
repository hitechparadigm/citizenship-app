import { router } from "expo-router";
import { Text, View } from "react-native";
import { Badge, Card, H1, H2, P, Row, Screen } from "../../src/components/ui";
import { L } from "../../src/i18n";
import { chapterMastery } from "../../src/lib/quiz";
import { ProvinceCard } from "../../src/components/dashboard";
import { useApp } from "../../src/store";
import { useColors, space } from "../../src/theme";

export default function Tests() {
  const { content, premium, progress, t, lang } = useApp();
  const c = useColors();
  const premiumOnly = (path: string, params?: Record<string, string>) => router.push(premium ? (params ? { pathname: path as any, params } : (path as any)) : "/premium");

  const Tile = ({ icon, title, desc, onPress }: { icon: string; title: string; desc: string; onPress: () => void }) => (
    <Card onPress={onPress}>
      <Row>
        <Text style={{ fontSize: 26 }}>{icon}</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>{title}</Text>
          <P sub style={{ fontSize: 14 }}>{desc}</P>
        </View>
        {!premium ? <Badge text="🔒" /> : <Text style={{ color: c.brand, fontSize: 22 }}>›</Text>}
      </Row>
    </Card>
  );

  return (
    <Screen>
      <H1>{t("tests")}</H1>
      <H2>{t("freeTests")}</H2>
      {content.freeTests.map((ft) => (
        <Card key={ft.id} onPress={() => router.push({ pathname: "/quiz", params: { mode: "free", id: ft.id } })}>
          <Row><Text style={{ fontSize: 22 }}>📝</Text><Text style={{ flex: 1, fontSize: 17, fontWeight: "600", color: c.text }}>{L(ft.title, lang)}</Text><Badge text={t("free")} tone="good" /></Row>
        </Card>
      ))}

      <ProvinceCard />

      <H2 style={{ marginTop: space(2) }}>{t("premium")}</H2>
      <Tile icon="⏱️" title={t("mockTest")} desc={t("mockDesc")} onPress={() => premiumOnly("/quiz", { mode: "mock" })} />
      <Tile icon="🧠" title={t("smartTest")} desc={t("smartDesc")} onPress={() => premiumOnly("/quiz", { mode: "smart" })} />
      <Tile icon="🎯" title={t("mistakes")} desc={t("mistakesDesc")} onPress={() => premiumOnly("/quiz", { mode: "mistakes" })} />
      <Tile icon="🃏" title={t("flashcards")} desc={t("flashDesc")} onPress={() => premiumOnly("/flashcards")} />
      <Tile icon="♾️" title={t("marathon")} desc={t("marathonDesc")} onPress={() => premiumOnly("/quiz", { mode: "marathon" })} />

      <H2 style={{ marginTop: space(2) }}>{t("chapterPractice")}</H2>
      {[...content.chapters].sort((a, b) => a.order - b.order).map((ch) => {
        const m = chapterMastery(content, progress, ch.id);
        const all = content.counts?.byChapter?.[ch.id] ?? m.total;
        return (
          <Card key={ch.id} onPress={() => router.push({ pathname: "/quiz", params: { mode: "chapter", chapter: ch.id } })}>
            <Row>
              <Text style={{ fontSize: 22 }}>{ch.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, color: c.text }}>{L(ch.title, lang)}</Text>
                {!premium && <P sub style={{ fontSize: 13 }}>{m.total} {t("questionsWord")} · {t("freeQuiz")} — Premium: {all}</P>}
              </View>
              {premium ? <Text style={{ color: c.sub, fontSize: 13 }}>{m.mastered}/{m.total}</Text> : <Badge text={t("free")} tone="good" />}
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}
