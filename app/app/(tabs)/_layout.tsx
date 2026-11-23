import { Tabs, router } from "expo-router";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { LangToggle } from "../../src/components/ui";
import { localeTag } from "../../src/i18n";
import { useApp } from "../../src/store";
import { gradientStyle, useColors, radius, space } from "../../src/theme";

const GLYPH: Record<string, string> = { index: "⌂", learn: "📖", tests: "✓", progress: "📈", settings: "⚙︎" };
const icon = (glyph: string) => ({ color }: { color: string }) => <Text style={{ fontSize: 20, color }}>{glyph}</Text>;
/** Wide screens (laptops, tablets in landscape) get a sidebar instead of bottom tabs. */
const WIDE = 900;

function NavItem({ label, glyph, active, onPress }: { label: string; glyph: string; active?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="link" accessibilityState={{ selected: !!active }} onPress={onPress}
      style={({ hovered }: any) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10,
        backgroundColor: active ? c.brandSoft : hovered ? c.bg : "transparent" })}>
      <Text style={{ width: 22, textAlign: "center", fontSize: 18, color: active ? c.brand : c.sub }}>{glyph}</Text>
      <Text style={{ fontSize: 15, fontWeight: active ? "800" : "500", color: active ? c.brand : c.text }}>{label}</Text>
    </Pressable>
  );
}

function Sidebar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { t, me, premium, lang } = useApp();
  const c = useColors();
  const until = me?.premiumUntil ? new Date(me.premiumUntil).toLocaleDateString(localeTag(lang), { day: "numeric", month: "long", year: "numeric" }) : null;
  return (
    <View style={{ width: 248, backgroundColor: c.card, borderRightWidth: 1, borderRightColor: c.border }}>
      <ScrollView contentContainerStyle={{ padding: space(5), gap: space(6), flexGrow: 1 }}>
        <Pressable accessibilityRole="link" onPress={() => navigation.navigate("index")} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ fontSize: 24 }}>🍁</Text>
          <View>
            <Text style={{ fontSize: 17, fontWeight: "800", color: c.text }}>True North Pass</Text>
            <Text style={{ fontSize: 12.5, fontWeight: "600", color: c.sub }}>{lang === "fr" ? "Préparation à la citoyenneté" : "Citizenship Test Prep"}</Text>
          </View>
        </Pressable>
        <View accessibilityRole="menu" style={{ gap: 2 }}>
          {state.routes.map((route, i) => (
            <NavItem key={route.key} label={String(descriptors[route.key].options.title ?? route.name)} glyph={GLYPH[route.name] ?? "•"}
              active={state.index === i} onPress={() => navigation.navigate(route.name)} />
          ))}
          <View style={{ height: 1, backgroundColor: c.border, marginVertical: space(2) }} />
          <NavItem label={t("glossary")} glyph="🔤" onPress={() => router.push("/glossary")} />
          <NavItem label={t("coach")} glyph="💬" onPress={() => router.push("/coach")} />
          <NavItem label={t("whosWho")} glyph="🏛️" onPress={() => router.push("/whoswho")} />
        </View>
        <View style={{ marginTop: "auto", gap: space(3) }}>
          {premium ? (
            <Pressable onPress={() => router.push("/devices")} style={{ padding: space(3), borderRadius: radius.sm, backgroundColor: c.bg, gap: 2 }}>
              <Text style={{ fontWeight: "800", color: c.text }}>⭐ Premium</Text>
              {until && <Text style={{ fontSize: 13, color: c.sub }}>{t("premiumUntil")} {until}</Text>}
              {!!me?.devices && <Text style={{ fontSize: 13, color: c.sub }}>{me.devices.length} / 3 · {t("devices")}</Text>}
            </Pressable>
          ) : (
            <Pressable onPress={() => router.push("/premium")} style={{ padding: space(3), borderRadius: radius.sm, backgroundColor: c.brand, ...gradientStyle(), gap: 2 }}>
              <Text style={{ fontWeight: "800", color: c.onBrand }}>⭐ {t("unlock")}</Text>
            </Pressable>
          )}
          <View style={{ alignSelf: "flex-start" }}><LangToggle /></View>
        </View>
      </ScrollView>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useApp();
  const c = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  return (
    <Tabs
      tabBar={wide ? (props) => <Sidebar {...props} /> : undefined}
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? "left" : "bottom",
        tabBarActiveTintColor: c.brand,
        tabBarInactiveTintColor: c.sub,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border, height: 64, paddingTop: 6, paddingBottom: 8 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
      }}>
      <Tabs.Screen name="index" options={{ title: t("home"), tabBarIcon: icon(GLYPH.index) }} />
      <Tabs.Screen name="learn" options={{ title: t("learn"), tabBarIcon: icon(GLYPH.learn) }} />
      <Tabs.Screen name="tests" options={{ title: t("tests"), tabBarIcon: icon(GLYPH.tests) }} />
      <Tabs.Screen name="progress" options={{ title: t("progress"), tabBarIcon: icon(GLYPH.progress) }} />
      <Tabs.Screen name="settings" options={{ title: t("settings"), tabBarIcon: icon(GLYPH.settings) }} />
    </Tabs>
  );
}
