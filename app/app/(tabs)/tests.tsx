import { router } from "expo-router";
import { Text, View } from "react-native";
import { Badge, Card, H1, H2, P, Row, Screen } from "../../src/components/ui";
import { L } from "../../src/i18n";
import { chapterMastery } from "../../src/lib/quiz";
import { useApp } from "../../src/store";
import { useColors, space } from "../../src/theme";

export default function Tests() {
  const { content, settings, premium, progress, t } = useApp();
  const c = useColors();
  const go = (params: Record<string, string>) => router.push(premium ? { pathname: "/quiz", params } : "/premium");

  const Tile = ({ icon, title, desc, params }: { icon: string; title: string; desc: string; params: Record<string, string> }) => (
    <Card onPress={() => go(params)}>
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
          <Row><Text style={{ fontSize: 22 }}>📝</Text><Text style={{ flex: 1, fontSize: 17, fontWeight: "600", color: c.text }}>{L(ft.title, settings.lang)}</Text><Badge text="FREE" tone="good" /></Row>
        </Card>
      ))}

      <H2 style={{ marginTop: space(2) }}>{t("premium")}</H2>
      <Tile icon="⏱️" title={t("mockTest")} desc={t("mockDesc")} params={{ mode: "mock" }} />
      <Tile icon="🎯" title={t("mistakes")} desc={t("mistakesDesc")} params={{ mode: "mistakes" }} />
      <Tile icon="♾️" title={t("marathon")} desc={t("marathonDesc")} params={{ mode: "marathon" }} />

      <H2 style={{ marginTop: space(2) }}>{t("chapterPractice")}</H2>
      {[...content.chapters].sort((a, b) => a.order - b.order).map((ch) => {
        const m = chapterMastery(content, progress, ch.id);
        return (
          <Card key={ch.id} onPress={() => go({ mode: "chapter", chapter: ch.id })}>
            <Row>
              <Text style={{ fontSize: 22 }}>{ch.icon}</Text>
              <Text style={{ flex: 1, fontSize: 16, color: c.text }}>{L(ch.title, settings.lang)}</Text>
              {premium ? <Text style={{ color: c.sub, fontSize: 13 }}>{m.mastered}/{m.total}</Text> : <Badge text="🔒" />}
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}
