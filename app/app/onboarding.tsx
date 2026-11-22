import { router } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { Bar, Button, H1, P, Row, Screen } from "../src/components/ui";
import { PROVINCES } from "../src/data/provinces";
import { L, languages } from "../src/i18n";
import { today } from "../src/lib/quiz";
import { remindersSupported, setDailyReminder } from "../src/lib/reminders";
import { useApp } from "../src/store";
import { useColors, radius, space } from "../src/theme";

const STEPS = 3;
const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return today(d); };

/** First run: language → province → test date (+ reminder). Every step can be skipped. */
export default function Onboarding() {
  const { t, lang, settings, setSettings, content } = useApp();
  const c = useColors();
  const [step, setStep] = useState(0);
  const [date, setDate] = useState(settings.testDate ?? "");
  const [remind, setRemind] = useState(settings.reminderHour !== undefined);

  const finish = async (thenTest = false) => {
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date));
    setSettings({ onboarded: true, testDate: ok ? date : settings.testDate });
    if (remind && remindersSupported && Platform.OS !== "web") {
      const granted = await setDailyReminder(19, "🍁 " + t("hello"), t("continue") + " →");
      if (granted) setSettings({ reminderHour: 19 });
    }
    if (thenTest) router.replace({ pathname: "/quiz", params: { mode: "free", id: content.freeTests[0]?.id } });
    else router.replace("/");
  };

  const Choice = ({ on, label, sub, onPress }: { on: boolean; label: string; sub?: string; onPress: () => void }) => (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress}
      style={({ pressed }) => ({ flexGrow: 1, flexBasis: "45%", padding: space(4), borderRadius: radius.md, borderWidth: 2,
        borderColor: on ? c.brand : c.border, backgroundColor: on ? c.brandSoft : c.card, opacity: pressed ? 0.9 : 1 })}>
      <Text style={{ fontSize: 17, fontWeight: "700", color: on ? c.brand : c.text }}>{label}</Text>
      {sub ? <Text style={{ fontSize: 13, color: c.sub, marginTop: 2 }}>{sub}</Text> : null}
    </Pressable>
  );

  return (
    <Screen>
      <Row style={{ gap: space(2) }}>
        {Array.from({ length: STEPS }, (_, k) => <View key={k} style={{ flex: 1 }}><Bar value={k <= step ? 1 : 0} /></View>)}
      </Row>

      {step === 0 && (
        <View style={{ gap: space(4) }}>
          <Text style={{ fontSize: 40 }}>🍁</Text>
          <H1>{t("obLangQ")}</H1>
          <P sub>{t("obLangNote")}</P>
          <Row style={{ flexWrap: "wrap" }}>
            {languages.map((l) => <Choice key={l.code} on={lang === l.code} label={l.label} onPress={() => setSettings({ lang: l.code })} />)}
          </Row>
        </View>
      )}

      {step === 1 && (
        <View style={{ gap: space(4) }}>
          <H1>{t("obProvinceQ")}</H1>
          <P sub>{t("obProvinceNote")}</P>
          <Row style={{ flexWrap: "wrap", gap: space(2) }}>
            {PROVINCES.map((p) => <Choice key={p.code} on={settings.province === p.code} label={L(p.name, lang)} sub={p.code} onPress={() => setSettings({ province: p.code })} />)}
          </Row>
        </View>
      )}

      {step === 2 && (
        <View style={{ gap: space(4) }}>
          <H1>{t("obDateQ")}</H1>
          <P sub>{t("obDateNote")}</P>
          <Row style={{ flexWrap: "wrap", gap: space(2) }}>
            <Choice on={date === plusDays(7)} label={t("in1w")} onPress={() => setDate(plusDays(7))} />
            <Choice on={date === plusDays(30)} label={t("in1m")} onPress={() => setDate(plusDays(30))} />
            <Choice on={date === plusDays(75)} label={t("in3m")} onPress={() => setDate(plusDays(75))} />
            <Choice on={date === ""} label={t("notSure")} onPress={() => setDate("")} />
          </Row>
          <TextInput value={date} onChangeText={setDate} placeholder={t("dateHint")} placeholderTextColor={c.sub} inputMode="numeric"
            accessibilityLabel={t("testDate")}
            style={{ borderWidth: 1, borderColor: c.border, borderRadius: radius.sm, padding: 12, fontSize: 17, color: c.text, backgroundColor: c.card }} />
          {remindersSupported && Platform.OS !== "web" && (
            <Choice on={remind} label={`⏰ ${t("obReminderQ")}`} sub="19:00" onPress={() => setRemind(!remind)} />
          )}
        </View>
      )}

      <Row style={{ marginTop: space(2) }}>
        {step > 0 && <Button kind="secondary" title={t("back")} onPress={() => setStep(step - 1)} style={{ width: 110 }} />}
        <Button style={{ flex: 1 }} title={step < STEPS - 1 ? t("next") : t("startStudying")} onPress={() => (step < STEPS - 1 ? setStep(step + 1) : finish())} />
      </Row>
      <Pressable accessibilityRole="button" onPress={() => finish(true)} style={{ alignSelf: "center", padding: space(2) }}>
        <Text style={{ color: c.sub, textDecorationLine: "underline" }}>{t("skipToTest")}</Text>
      </Pressable>
    </Screen>
  );
}
