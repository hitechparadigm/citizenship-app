import { router } from "expo-router";
import { Text, View } from "react-native";
import { Badge, Button, Card, H1, H2, LangToggle, P, Row, SaleBanner, Screen } from "../../src/components/ui";
import { L } from "../../src/i18n";
import { readiness } from "../../src/lib/quiz";
import { useApp } from "../../src/store";
import { useColors, space } from "../../src/theme";

export default function Home() {
  const { t, content, settings, premium, progress, lang } = useApp();
  const c = useColors();
  const days = settings.testDate ? Math.ceil((new Date(settings.testDate).getTime() - Date.now()) / 86_400_000) : null;
  const total = content.counts?.questions ?? content.questions.length;
  const ready = premium ? readiness(content, progress) : null;
  const lastLesson = content.lessons.find((l) => !progress.lessonsDone.includes(l.id));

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
        {ready !== null && (
          <Text style={{ color: c.onBrand, fontSize: 15 }}>{t("readiness")}: <Text style={{ fontWeight: "800" }}>{ready}%</Text></Text>
        )}
      </View>

      <SaleBanner onPress={() => router.push("/premium")} />

      {premium && (
        <Row style={{ gap: space(3) }}>
          <Card style={{ flex: 1 }} onPress={() => router.push({ pathname: "/quiz", params: { mode: "mock" } })}>
            <Text style={{ fontSize: 24 }}>⏱️</Text>
            <H2>{t("mockTest")}</H2>
            <P sub style={{ fontSize: 14 }}>20 · 45 min</P>
          </Card>
          {lastLesson && (
            <Card style={{ flex: 1 }} onPress={() => router.push(`/lesson/${lastLesson.id}`)}>
              <Text style={{ fontSize: 24 }}>📖</Text>
              <H2>{t("continue")}</H2>
              <P sub style={{ fontSize: 14 }} >{L(lastLesson.title, lang)}</P>
            </Card>
          )}
        </Row>
      )}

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
              <P sub style={{ fontSize: 14 }}>{ft.questionIds.length} {t("question").toLowerCase()}s</P>
            </View>
            <Text style={{ color: c.brand, fontSize: 22 }}>›</Text>
          </Row>
        </Card>
      ))}

      {!premium && (
        <Card style={{ borderColor: c.brand, borderWidth: 1.5, gap: space(3) }}>
          <Badge text={t("premium")} />
          <H2>{t("unlock")}</H2>
          <View style={{ gap: space(1.5) }}>
            {[
              `${total}+ ${t("question").toLowerCase()}s`,
              `${content.counts?.lessons ?? content.lessons.length} ${t("lessons")} · 🔊 ${t("listen")}`,
              t("mockTest"), t("progress"), t("mistakes"),
            ].map((x) => <P key={x}>✓ {x}</P>)}
          </View>
          <Button title={t("unlock")} onPress={() => router.push("/premium")} />
        </Card>
      )}

      <P sub style={{ fontSize: 12, textAlign: "center" }}>{t("disclaimer")}</P>
    </Screen>
  );
}
