import { router } from "expo-router";
import { Text, View } from "react-native";
import { Bar, Button, Card, H1, H2, P, Ring, Row, Screen } from "../../src/components/ui";
import { TEST } from "../../src/config";
import { L, localeTag } from "../../src/i18n";
import { chapterMastery, readiness } from "../../src/lib/quiz";
import { useApp } from "../../src/store";
import { useColors, space } from "../../src/theme";

export default function ProgressScreen() {
  const { content, progress, premium, settings, t, lang, me, offer } = useApp();
  const c = useColors();

  if (!premium) {
    // Free users: their free-test best scores (kept on this device), then what Premium adds.
    const best = settings.freeBest ?? {};
    const trialN = me ? me.trialDays ?? 0 : offer?.trialDays ?? 0;
    return (
      <Screen>
        <H1>{t("progress")}</H1>
        <Card style={{ gap: space(3) }}>
          <H2>{t("freeScores")}</H2>
          {content.freeTests.map((ft) => {
            const s = best[ft.id];
            return (
              <Card key={ft.id} onPress={() => router.push({ pathname: "/quiz", params: { mode: "free", id: ft.id } })} style={{ backgroundColor: c.bg, padding: space(3) }}>
                <Row>
                  <Text style={{ flex: 1, fontSize: 16, fontWeight: "600", color: c.text }}>{L(ft.title, lang)}</Text>
                  <Text style={{ fontWeight: "800", color: s === undefined ? c.sub : s >= TEST.passMark ? c.good : c.bad }}>{s === undefined ? t("notTaken") : `${s}/${TEST.questions}`}</Text>
                </Row>
              </Card>
            );
          })}
        </Card>
        <Card style={{ gap: space(3), alignItems: "center", paddingVertical: space(6) }}>
          <Text style={{ fontSize: 40 }}>📈</Text>
          <H2 style={{ textAlign: "center" }}>{t("progressLocked")}</H2>
          <P sub style={{ textAlign: "center" }}>{t("progressLockedDesc")}</P>
          <Button title={trialN > 0 ? `🎁 ${t("trialCta").replace("{n}", String(trialN))}` : t("seePremium")} onPress={() => router.push("/premium")} style={{ alignSelf: "stretch" }} />
        </Card>
      </Screen>
    );
  }

  const exams = progress.attempts.filter((a) => a.mode === "mock" || a.mode === "free");
  const avg = exams.length ? Math.round(exams.reduce((s, a) => s + a.score / a.total, 0) / exams.length * 100) : 0;
  const passed = exams.filter((a) => a.total === TEST.questions && a.score >= TEST.passMark).length;
  const ready = readiness(content, progress);

  return (
    <Screen>
      <H1>{t("progress")}</H1>
      <Card style={{ alignItems: "center", gap: space(2) }}>
        <Ring pct={ready} size={130} label={t("readiness")} />
        <Row style={{ justifyContent: "space-around", alignSelf: "stretch", marginTop: space(2) }}>
          {[[exams.length, t("attempts")], [`${avg}%`, t("avgScore")], [passed, t("passedTests")]].map(([v, l]) => (
            <View key={String(l)} style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 22, fontWeight: "800", color: c.text }}>{v}</Text>
              <Text style={{ fontSize: 13, color: c.sub }}>{l}</Text>
            </View>
          ))}
        </Row>
      </Card>

      <H2>{t("chapterPractice")}</H2>
      {[...content.chapters].sort((a, b) => a.order - b.order).map((ch) => {
        const m = chapterMastery(content, progress, ch.id);
        const pct = m.total ? m.mastered / m.total : 0;
        return (
          <Card key={ch.id} style={{ gap: space(2) }} onPress={() => router.push({ pathname: "/quiz", params: { mode: "chapter", chapter: ch.id } })}>
            <Row><Text>{ch.icon}</Text><Text style={{ flex: 1, color: c.text, fontWeight: "600" }}>{L(ch.title, lang)}</Text><Text style={{ color: c.sub }}>{Math.round(pct * 100)}%</Text></Row>
            <Bar value={pct} tone={pct >= 0.75 ? c.good : c.brand} />
          </Card>
        );
      })}

      {exams.length > 0 && <H2>{t("history")}</H2>}
      {exams.slice(0, 10).map((a) => (
        <Card key={a.id}>
          <Row>
            <Text style={{ fontSize: 18 }}>{a.score >= TEST.passMark ? "✅" : "⭕"}</Text>
            <Text style={{ flex: 1, color: c.text }}>{new Date(a.at).toLocaleDateString(localeTag(lang))} · {a.mode === "mock" ? t("mockTest") : t("freeTests")}</Text>
            <Text style={{ fontWeight: "800", color: c.text }}>{a.score}/{a.total}</Text>
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
