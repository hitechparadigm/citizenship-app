import { Platform, useColorScheme } from "react-native";
import { useApp } from "./store";

import tokens from "./brand.json";

// Colours live in src/brand.json (shared with the website, admin and share images).
const light = tokens.light;
const dark: typeof light = tokens.dark;
export type Colors = typeof light;

/** "dark" (the website's night look) is the default; "light" matches the website's daylight sections. */
export function useScheme(): "dark" | "light" {
  const system = useColorScheme();
  const { settings } = useApp();
  const mode = settings.theme === "system" ? system ?? "dark" : settings.theme;
  return mode === "light" ? "light" : "dark";
}
export function useColors(): Colors {
  return useScheme() === "dark" ? dark : light;
}
/** Web only: the same soft aurora/maple glow the website's night sections use, behind every screen. */
export function backdropStyle(scheme: "dark" | "light"): any {
  if (Platform.OS !== "web") return {};
  return scheme === "dark"
    ? { backgroundImage: "radial-gradient(900px 520px at 0% 0%, rgba(63,193,165,.07), transparent 60%), radial-gradient(900px 520px at 100% 0%, rgba(232,80,106,.08), transparent 60%)", backgroundAttachment: "fixed" }
    : { backgroundImage: "radial-gradient(900px 520px at 0% 0%, rgba(63,193,165,.07), transparent 60%), radial-gradient(900px 520px at 100% 100%, rgba(232,80,106,.05), transparent 60%)", backgroundAttachment: "fixed" };
}

export const radius = { sm: 10, md: 16, lg: 24 };

/** The pomegranate gradient (lighter to deeper) for hero surfaces and primary buttons.
 *  Spread into a style: native draws it with experimental_backgroundImage, web with CSS; older engines keep the solid colour. */
const g = tokens.brand.gradient;
export const brandGradientCss = `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`;
export function gradientStyle(): any {
  return Platform.OS === "web"
    ? { backgroundColor: tokens.brand.primary, backgroundImage: brandGradientCss }
    : { backgroundColor: tokens.brand.primary, experimental_backgroundImage: brandGradientCss };
}
export const brand = tokens.brand;
export const space = (n: number) => n * 4;
