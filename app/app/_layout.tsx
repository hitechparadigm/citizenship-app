import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider } from "../src/store";
import { useEffect } from "react";
import { Platform } from "react-native";
import { useColors, useScheme } from "../src/theme";

function Nav() {
  const c = useColors();
  const scheme = useScheme();
  // Web: the page behind the app (overscroll, browser UI tint) matches the theme.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    document.documentElement.style.backgroundColor = c.bg;
    document.documentElement.style.colorScheme = scheme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", c.bg);
  }, [c.bg, scheme]);
  // Web, keyboard users: a strong, theme-matched focus ring on every control, so Tab/Shift+Tab is always visible
  // (AGENTS.md rule 8). react-native-web elements keep the browser's own :focus-visible behaviour; this only
  // makes it clearly visible against the app's gradients and dark background, it does not change what is focusable.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const id = "a11y-focus-visible";
    const style = (document.getElementById(id) as HTMLStyleElement) ?? document.createElement("style");
    style.id = id;
    style.textContent = `:focus-visible { outline: 3px solid ${c.brand} !important; outline-offset: 2px; border-radius: 4px; }`;
    if (!style.isConnected) document.head.appendChild(style);
  }, [c.brand]);
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="quiz" options={{ gestureEnabled: false }} />
        <Stack.Screen name="premium" options={{ presentation: "modal" }} />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
      </Stack>
    </>
  );
}

export default function Root() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Nav />
      </AppProvider>
    </SafeAreaProvider>
  );
}
