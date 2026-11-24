import { router } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Card, H1, H2, P, Row, Screen, Button } from "../src/components/ui";
import { PROVINCES } from "../src/data/provinces";
import { L, localeTag } from "../src/i18n";
import { useApp } from "../src/store";
import { useColors, radius, space } from "../src/theme";
import { goBack } from "../src/lib/nav";

// House of Commons member search (by name, riding or postal code), in the user's language.
const MP_SEARCH = { en: "https://www.ourcommons.ca/members/en", fr: "https://www.noscommunes.ca/members/fr" } as const;

/** Office-holders the guide asks you to know ("How much do you know about your government?"). Free for everyone. */
export default function WhosWho() {
  const { content, settings, setSettings, lang, t } = useApp();
  const c = useColors();
  const o = content.officials;
  const [picking, setPicking] = useState(!settings.province);
  const prov = PROVINCES.find((p) => p.code === settings.province);
  const local = prov ? o?.provinces[prov.code] : undefined;

  const Line = ({ role, name }: { role: string; name?: string }) => (
    <Row style={{ justifyContent: "space-between", alignItems: "flex-start", paddingVertical: space(2), borderBottomWidth: 1, borderBottomColor: c.border }}>
      <Text style={{ flex: 1, color: c.sub, fontSize: 15 }}>{role}</Text>
      <Text style={{ flex: 1.2, color: c.text, fontSize: 16, fontWeight: "700", textAlign: "right" }}>{name || "—"}</Text>
    </Row>
  );

  return (
    <Screen>
      <Row><Pressable onPress={() => goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("back")}><Text style={{ fontSize: 26, color: c.brand }}>‹</Text></Pressable><H1>{t("whosWho")}</H1></Row>
      <P sub>{t("whosWhoDesc")}</P>

      <Card style={{ gap: space(1) }}>
        <H2>🇨🇦 {t("federal")}</H2>
        {(o?.federal ?? []).map((f) => <Line key={f.role.en} role={L(f.role, lang)} name={lang === "fr" && f.nameFr ? f.nameFr : f.name} />)}
      </Card>

      <Card style={{ gap: space(2) }}>
        <Row style={{ justifyContent: "space-between" }}>
          <H2>{prov ? `📍 ${L(prov.name, lang)}` : t("yourProvince")}</H2>
          {prov && !picking && <Pressable onPress={() => setPicking(true)} accessibilityRole="button"><Text style={{ color: c.brand, fontWeight: "700" }}>{t("change")}</Text></Pressable>}
        </Row>
        {picking ? (
          <>
            <P sub>{t("chooseProvince")}</P>
            <Row style={{ flexWrap: "wrap", gap: space(2) }}>
              {PROVINCES.map((p) => (
                <Pressable key={p.code} accessibilityRole="radio" accessibilityState={{ selected: settings.province === p.code }}
                  onPress={() => { setSettings({ province: p.code }); setPicking(false); }}
                  style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: settings.province === p.code ? c.brand : c.border, backgroundColor: settings.province === p.code ? c.brandSoft : c.card }}>
                  <Text style={{ color: c.text, fontWeight: "600" }}>{L(p.name, lang)}</Text>
                </Pressable>
              ))}
            </Row>
          </>
        ) : prov ? (
          <View>
            <Line role={t("premier")} name={local?.premier} />
            <Line role={prov.territory ? t("commissioner") : t("ltGov")} name={local?.crown} />
            <Line role={lang === "fr" ? "Capitale" : "Capital"} name={L(prov.capital, lang)} />
            <P sub style={{ fontSize: 13, marginTop: space(2) }}>{t("provNote")}</P>
            <Button title={`📍 ${t("provPractise")}`} onPress={() => router.push({ pathname: "/quiz", params: { mode: "province", id: prov.code } })} style={{ marginTop: space(2) }} />
          </View>
        ) : null}
      </Card>

      <Card onPress={() => Linking.openURL(MP_SEARCH[lang === "fr" ? "fr" : "en"])}>
        <Row><Text style={{ fontSize: 22 }}>🏛️</Text><Text style={{ flex: 1, color: c.text, fontSize: 16, fontWeight: "600" }}>{t("findMp")}</Text><Text style={{ color: c.brand }}>↗</Text></Row>
      </Card>

      {o?.asOf && <P sub style={{ fontSize: 13, textAlign: "center" }}>{t("asOf")}: {new Date(o.asOf + "T12:00:00").toLocaleDateString(localeTag(lang), { year: "numeric", month: "long", day: "numeric" })}</P>}
    </Screen>
  );
}
