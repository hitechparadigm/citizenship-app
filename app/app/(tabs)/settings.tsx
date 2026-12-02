import { router } from "expo-router";
import { createElement, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Alert, Linking, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Button, Card, H1, H2, P, Row, Screen } from "../../src/components/ui";
import { config, demoMode } from "../../src/config";
import { languages, localeTag } from "../../src/i18n";
import { restore } from "../../src/lib/purchases";
import { remindersSupported, setDailyReminder } from "../../src/lib/reminders";
import { useApp } from "../../src/store";
import { useColors, radius, space } from "../../src/theme";

function LinkRow({ label, sub, onPress }: { label: string; sub?: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, gap: space(2) }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, color: c.text }}>{label}</Text>
        {!!sub && <Text style={{ fontSize: 13, color: c.sub }}>{sub}</Text>}
      </View>
      <Text style={{ color: c.brand, fontSize: 18 }}>↗</Text>
    </Pressable>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  const c = useColors();
  return (
    <Row style={{ backgroundColor: c.bg, borderRadius: radius.sm, padding: 4, gap: 4 }}>
      {options.map((o) => (
        <Pressable key={o.v} accessibilityRole="button" accessibilityState={{ selected: value === o.v }} onPress={() => onChange(o.v)}
          style={{ flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: "center", backgroundColor: value === o.v ? c.card : "transparent" }}>
          <Text style={{ color: value === o.v ? c.brand : c.sub, fontWeight: "700" }}>{o.label}</Text>
        </Pressable>
      ))}
    </Row>
  );
}

export default function SettingsScreen() {
  const { settings, setSettings, me, premium, t, signIn, signOut, deleteAccount, resetProgress, refreshMe, lang, offer } = useApp();
  const c = useColors();
  const [date, setDate] = useState(settings.testDate ?? "");
  const [busy, setBusy] = useState(false);

  const confirm = (title: string, msg: string, onOk: () => void) => {
    if (Platform.OS === "web") { if (window.confirm(`${title}\n\n${msg}`)) onOk(); }
    else Alert.alert(title, msg, [{ text: t("cancel"), style: "cancel" }, { text: "OK", style: "destructive", onPress: onOk }]);
  };

  return (
    <Screen>
      <H1>{t("settings")}</H1>

      {(demoMode || me) && <Card style={{ gap: space(3) }}>
        {demoMode ? <P sub>{t("demoMode")}</P> : me ? (
          <>
            <Row style={{ alignItems: "center", gap: space(3) }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.brandSoft, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: c.brand, fontWeight: "900", fontSize: 18 }}>{(me.email ?? "?").charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, color: c.sub }}>{t("signedInAs")}</Text>
                <Text style={{ fontSize: 16, fontWeight: "700", color: c.text }} numberOfLines={1}>{me.email}</Text>
                <Text style={{ fontSize: 14, color: c.sub }}>{premium ? "⭐ Premium" : me.deviceLimit ? `⭐ Premium · ${t("deviceLimitTitle")}` : t("freePlan")}{me.entitled && me.premiumUntil ? ` · ${t(me.trial ? "trialUntil" : "premiumUntil")} ${new Date(me.premiumUntil).toLocaleDateString(localeTag(lang), { day: "numeric", month: "long", year: "numeric" })}` : ""}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={signOut} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1.5, borderColor: c.border, minHeight: 44 }}>
                <Ionicons name="log-out-outline" size={20} color={c.text} />
                <Text style={{ color: c.text, fontWeight: "700" }}>{t("signOut")}</Text>
              </Pressable>
            </Row>
            {me.entitled && <Button kind={me.deviceLimit ? "primary" : "secondary"} title={t("manageDevices")} onPress={() => router.push("/devices")} />}
            {!premium && !me.entitled && <Button title={t("unlock")} onPress={() => router.push("/premium")} />}
            {Platform.OS !== "web" && (
              <Button kind="secondary" title={t("restore")} loading={busy} onPress={async () => { setBusy(true); try { await restore(); await refreshMe(); } finally { setBusy(false); } }} />
            )}
          </>
        ) : null}
      </Card>}

      <Card style={{ gap: space(3) }}>
        <H2>{t("language")}</H2>
        <Segmented value={settings.lang} options={[{ v: "auto" as const, label: t("auto") }, ...languages.map((l) => ({ v: l.code, label: l.label }))]} onChange={(lang) => setSettings({ lang })} />
        <H2>{t("theme")}</H2>
        <Segmented value={settings.theme} options={[{ v: "dark", label: t("dark") }, { v: "light", label: t("light") }, { v: "system", label: t("system") }]} onChange={(theme) => setSettings({ theme })} />
        <H2>{t("textSize")}</H2>
        {Platform.OS === "web"
          ? <Segmented value={settings.textSize ?? "m"} options={[{ v: "m", label: "A" }, { v: "l", label: "A+" }, { v: "xl", label: "A++" }]} onChange={(textSize) => setSettings({ textSize })} />
          : <P sub>{t("textSizeNative")}</P>}
      </Card>

      {/* Signed out: preferences come first (that's why people open Settings); the account invitation follows. */}
      {!demoMode && !me && (
        <Card style={{ gap: space(3) }}>
          <H2>{t("account")}</H2>
          <P sub>{(offer?.trialDays ?? 0) > 0 ? t("signInWhyTrial").replace("{n}", String(offer!.trialDays)) : t("signInWhy")}</P>
          <Button title={t("signIn")} onPress={signIn} />
        </Card>
      )}

      <Card style={{ gap: space(3) }}>
        <H2>{t("testDate")}</H2>
        {Platform.OS === "web"
          ? createElement("input", {
              type: "date", value: date, min: new Date().toISOString().slice(0, 10), "aria-label": t("testDate"),
              onChange: (e: any) => { const v = e.target.value; setDate(v); setSettings({ testDate: /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined }); },
              style: { border: `1px solid ${c.border}`, borderRadius: radius.sm, padding: 12, fontSize: 17, color: c.text, background: c.card, fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', minHeight: 48, boxSizing: "border-box", width: "100%" },
            })
          : <TextInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor={c.sub} inputMode="numeric"
              onBlur={() => setSettings({ testDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined })}
              style={{ borderWidth: 1, borderColor: c.border, borderRadius: radius.sm, padding: 12, fontSize: 17, color: c.text }} />}
        {remindersSupported && (
          <>
            <H2>{t("reminders")}</H2>
            <Segmented value={settings.reminderHour === undefined ? "off" : String(settings.reminderHour)}
              options={[{ v: "off", label: t("off2") }, { v: "8", label: "8:00" }, { v: "12", label: "12:00" }, { v: "19", label: "19:00" }]}
              onChange={async (v) => {
                const hour = v === "off" ? undefined : Number(v);
                const ok = await setDailyReminder(hour, "🍁 " + t("hello"), t("continue") + " →");
                if (ok) setSettings({ reminderHour: hour });
              }} />
          </>
        )}
      </Card>


      <Card onPress={() => router.push("/whoswho")}><Row><Text style={{ flex: 1, fontSize: 17, color: c.text }}>{t("yourProvince")}{settings.province ? ` · ${settings.province}` : ""}</Text><Text style={{ color: c.brand }}>›</Text></Row></Card>
      <Card onPress={() => router.push("/glossary")}><Row><Text style={{ flex: 1, fontSize: 17, color: c.text }}>{t("glossary")}</Text><Text style={{ color: c.brand }}>›</Text></Row></Card>
      <Card style={{ gap: space(1) }}>
        <H2>{t("helpTitle")}</H2>
        <LinkRow label={t("emailUs")} sub="hello@truenorthpass.ca" onPress={() => Linking.openURL("mailto:hello@truenorthpass.ca")} />
        {!!config.webUrl && <LinkRow label={t("faqLink")} onPress={() => Linking.openURL(`${config.webUrl}${lang === "fr" ? "/fr/" : "/en/"}#faq`)} />}
        <P sub style={{ fontSize: 13, marginTop: space(2) }}>{t("officialSources")}</P>
        <LinkRow label={lang === "fr" ? "Découvrir le Canada (guide officiel)" : "Discover Canada (official guide)"} onPress={() => Linking.openURL(lang === "fr" ? "https://www.canada.ca/fr/immigration-refugies-citoyennete/organisation/publications-guides/decouvrir-canada.html" : "https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/discover-canada.html")} />
        <LinkRow label={t("testInfo")} onPress={() => Linking.openURL(lang === "fr" ? "https://www.canada.ca/fr/immigration-refugies-citoyennete/services/citoyennete-canadienne/examen/etudier.html" : "https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-citizenship/test/study.html")} />
        <LinkRow label="IRCC — canada.ca" onPress={() => Linking.openURL(lang === "fr" ? "https://www.canada.ca/fr/immigration-refugies-citoyennete.html" : "https://www.canada.ca/en/immigration-refugees-citizenship.html")} />
      </Card>

      {!!me && (
        <View style={{ gap: space(1), alignItems: "center" }}>
          {premium && <Button kind="ghost" title={t("resetProgress")} onPress={() => confirm(t("resetProgress"), t("resetConfirm"), resetProgress)} />}
          <Button kind="ghost" title={t("deleteAccount")} onPress={() => confirm(t("deleteAccount"), t("deleteConfirm"), () => { deleteAccount().catch(() => { if (Platform.OS === "web") window.alert(t("deleteFailed")); else Alert.alert(t("deleteAccount"), t("deleteFailed")); }); })} />
        </View>
      )}

      <View style={{ gap: space(1) }}>
        <P sub style={{ fontSize: 13, textAlign: "center" }}>{t("disclaimer")}</P>
        <P sub style={{ fontSize: 13, textAlign: "center" }}>{t("originalWork")}</P>
        {!!config.webUrl && (
          <Row style={{ justifyContent: "center", gap: space(4) }}>
            <Text style={{ color: c.brand, fontSize: 13 }} accessibilityRole="link" onPress={() => Linking.openURL(`${config.webUrl}${lang === "fr" ? "/fr/confidentialite/" : "/privacy/"}`)}>{t("privacy")}</Text>
            <Text style={{ color: c.brand, fontSize: 13 }} accessibilityRole="link" onPress={() => Linking.openURL(`${config.webUrl}${lang === "fr" ? "/fr/conditions/" : "/terms/"}`)}>{t("terms")}</Text>
          </Row>
        )}
      </View>
    </Screen>
  );
}
