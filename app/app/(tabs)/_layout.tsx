import { Tabs, router } from "expo-router";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LangToggle } from "../../src/components/ui";
import { localeTag } from "../../src/i18n";
import { useApp } from "../../src/store";
import { gradientStyle, useColors, radius, space } from "../../src/theme";

type IconName = keyof typeof Ionicons.glyphMap;
const ICON: Record<string, [IconName, IconName]> = {
  index: ["home-outline", "home"], learn: ["book-outline", "book"], tests: ["checkbox-outline", "checkbox"],
  progress: ["stats-chart-outline", "stats-chart"], settings: ["settings-outline", "settings"],
  glossary: ["text-outline", "text"], coach: ["chatbubble-ellipses-outline", "chatbubble-ellipses"], whoswho: ["business-outline", "business"],
};
const icon = (name: string) => ({ color, focused, size }: { color: string; focused: boolean; size: number }) =>
  <Ionicons name={ICON[name][focused ? 1 : 0]} size={Math.max(24, size)} color={color} />;
/** Wide screens (laptops, tablets in landscape) get a sidebar instead of bottom tabs. */
const WIDE = 900;

function NavItem({ label, name, active, onPress }: { label: string; name: string; active?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="link" accessibilityState={{ selected: !!active }} onPress={onPress}
      style={({ hovered }: any) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10,
        backgroundColor: active ? c.brandSoft : hovered ? c.bg : "transparent" })}>
      <Ionicons name={ICON[name]?.[active ? 1 : 0] ?? "ellipse-outline"} size={22} color={active ? c.brand : c.sub} />
      <Text style={{ fontSize: 16, fontWeight: active ? "800" : "500", color: active ? c.brand : c.text }}>{label}</Text>
    </Pressable>
  );
}

function Sidebar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { t, me, premium, lang, signIn, signOut, offer } = useApp();
  const c = useColors();
  const until = me?.premiumUntil ? new Date(me.premiumUntil).toLocaleDateString(localeTag(lang), { day: "numeric", month: "long", year: "numeric" }) : null;
  return (
    <View style={{ width: 248, backgroundColor: c.card, borderRightWidth: 1, borderRightColor: c.border }}>
      <ScrollView contentContainerStyle={{ padding: space(5), gap: space(6), flexGrow: 1 }}>
        <Pressable accessibilityRole="link" onPress={() => navigation.navigate("index")} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ fontSize: 24 }}>🍁</Text>
          <View>
            <Text style={{ fontSize: 17, fontWeight: "800", color: c.text }}>True North Pass</Text>
            <Text style={{ fontSize: 13, fontWeight: "600", color: c.sub }}>{lang === "fr" ? "Préparation à la citoyenneté" : "Citizenship Test Prep"}</Text>
          </View>
        </Pressable>
        <View accessibilityRole="menu" style={{ gap: 2 }}>
          {state.routes.map((route, i) => (
            <NavItem key={route.key} label={String(descriptors[route.key].options.title ?? route.name)} name={route.name}
              active={state.index === i} onPress={() => navigation.navigate(route.name)} />
          ))}
          <View style={{ height: 1, backgroundColor: c.border, marginVertical: space(2) }} />
          <NavItem label={t("glossary")} name="glossary" onPress={() => router.push("/glossary")} />
          {offer?.coach && <NavItem label={t("coach")} name="coach" onPress={() => router.push("/coach")} />}
          <NavItem label={t("whosWho")} name="whoswho" onPress={() => router.push("/whoswho")} />
        </View>
        <View style={{ marginTop: "auto", gap: space(3) }}>
          {me ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c.brandSoft, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: c.brand, fontWeight: "900" }}>{(me.email ?? "?").charAt(0).toUpperCase()}</Text>
              </View>
              <Text style={{ flex: 1, fontSize: 13, color: c.sub }} numberOfLines={1}>{me.email}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t("signOut")} onPress={signOut} hitSlop={8}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, padding: 6 }}>
                <Ionicons name="log-out-outline" size={20} color={c.text} />
                <Text style={{ fontSize: 13, fontWeight: "700", color: c.text }}>{t("signOut")}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => signIn()} style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: space(3), borderRadius: radius.sm, borderWidth: 1.5, borderColor: c.border }}>
              <Ionicons name="log-in-outline" size={20} color={c.text} />
              <Text style={{ fontWeight: "700", color: c.text }}>{t("signIn")}</Text>
            </Pressable>
          )}
          {premium ? (
            <Pressable onPress={() => router.push("/devices")} style={{ padding: space(3), borderRadius: radius.sm, backgroundColor: c.bg, gap: 2 }}>
              <Text style={{ fontWeight: "800", color: c.text }}>⭐ Premium</Text>
              {until && <Text style={{ fontSize: 13, color: c.sub }}>{t(me?.trial ? "trialUntil" : "premiumUntil")} {until}</Text>}
              {!!me?.devices && <Text style={{ fontSize: 13, color: c.sub }}>{me.devices.length} / 3 · {t("devices")}</Text>}
            </Pressable>
          ) : (
            <Pressable onPress={() => router.push("/premium")} style={{ padding: space(3), borderRadius: radius.sm, backgroundColor: c.brand, ...gradientStyle(), gap: 2 }}>
              <Text style={{ fontWeight: "800", color: c.onBrand }}>⭐ {t("unlock")}</Text>
              {!!me?.trialDays && <Text style={{ fontSize: 13, color: c.onBrand }}>🎁 {t("trialCta").replace("{n}", String(me.trialDays))}</Text>}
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
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border, height: 72, paddingTop: 8, paddingBottom: 10 },
        tabBarLabelStyle: { fontSize: 13, fontWeight: "700", marginTop: 2 },
        tabBarItemStyle: { minHeight: 48 },
      }}>
      <Tabs.Screen name="index" options={{ title: t("home"), tabBarIcon: icon("index") }} />
      <Tabs.Screen name="learn" options={{ title: t("learn"), tabBarIcon: icon("learn") }} />
      <Tabs.Screen name="tests" options={{ title: t("tests"), tabBarIcon: icon("tests") }} />
      <Tabs.Screen name="progress" options={{ title: t("progress"), tabBarIcon: icon("progress") }} />
      <Tabs.Screen name="settings" options={{ title: t("settings"), tabBarIcon: icon("settings") }} />
    </Tabs>
  );
}
