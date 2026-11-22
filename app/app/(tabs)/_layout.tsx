import { Tabs } from "expo-router";
import { Text } from "react-native";
import { useApp } from "../../src/store";
import { useColors } from "../../src/theme";

const icon = (glyph: string) => ({ color }: { color: string }) => <Text style={{ fontSize: 20, color }}>{glyph}</Text>;

export default function TabsLayout() {
  const { t } = useApp();
  const c = useColors();
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: c.brand,
      tabBarInactiveTintColor: c.sub,
      tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border, height: 64, paddingTop: 6, paddingBottom: 8 },
      tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
    }}>
      <Tabs.Screen name="index" options={{ title: t("home"), tabBarIcon: icon("⌂") }} />
      <Tabs.Screen name="learn" options={{ title: t("learn"), tabBarIcon: icon("📖") }} />
      <Tabs.Screen name="tests" options={{ title: t("tests"), tabBarIcon: icon("✓") }} />
      <Tabs.Screen name="progress" options={{ title: t("progress"), tabBarIcon: icon("📈") }} />
      <Tabs.Screen name="settings" options={{ title: t("settings"), tabBarIcon: icon("⚙︎") }} />
    </Tabs>
  );
}
