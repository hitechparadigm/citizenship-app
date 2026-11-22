// Premium devices: up to 3 at a time. Shown from Settings, and when this device is over the limit.
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import { Button, Card, H1, P, Row, Screen } from "../src/components/ui";
import { localeTag } from "../src/i18n";
import { api } from "../src/lib/api";
import { useApp } from "../src/store";
import { useColors, space } from "../src/theme";

export default function Devices() {
  const { t, me, refreshMe, lang } = useApp();
  const c = useColors();
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { refreshMe(); }, [refreshMe]);

  const when = (iso: string) => new Date(iso).toLocaleDateString(localeTag(lang), { day: "numeric", month: "short", year: "numeric" });
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const remove = (id: string, name: string) => {
    const go = async () => {
      setBusy(id);
      try { await api(`/me/devices/${encodeURIComponent(id)}`, { method: "DELETE", auth: true }); await refreshMe(); }
      finally { setBusy(null); }
    };
    if (Platform.OS === "web") { if (window.confirm(`${name}\n\n${t("removeDeviceConfirm")}`)) go(); }
    else Alert.alert(name, t("removeDeviceConfirm"), [{ text: t("cancel"), style: "cancel" }, { text: t("remove"), style: "destructive", onPress: go }]);
  };

  const list = me?.devices ?? [];
  return (
    <Screen>
      <Row><Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("back")}><Text style={{ fontSize: 26, color: c.brand }}>‹</Text></Pressable><H1>{t("devices")}</H1></Row>

      {me?.deviceLimit ? (
        <Card style={{ gap: space(2), borderColor: c.brand, borderWidth: 2 }}>
          <P style={{ fontWeight: "800" }}>{t("deviceLimitTitle")}</P>
          <P>{t("deviceLimitMsg")}</P>
        </Card>
      ) : <P sub>{t("devicesIntro")}</P>}

      {list.length > 0 && (
        <Card style={{ gap: space(3) }}>
          {list.map((d) => (
            <Row key={d.id} style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 22 }}>{/App/.test(d.name) || /iPhone|Android|iPad/.test(d.name) ? "📱" : "💻"}</Text>
              <View style={{ flex: 1 }}>
                <P style={{ fontWeight: "700" }}>{d.name}{d.current ? ` · ${t("thisDevice")}` : ""}</P>
                <P sub style={{ fontSize: 13 }}>{t("lastUsed")} {when(d.last)}</P>
              </View>
              {!d.current && <Button kind="secondary" title={t("remove")} loading={busy === d.id} onPress={() => remove(d.id, d.name)} />}
            </Row>
          ))}
        </Card>
      )}

      {me?.premium && me.deviceLimit === false && <Button kind="ghost" title={t("backHome")} onPress={() => router.replace("/")} />}
    </Screen>
  );
}
