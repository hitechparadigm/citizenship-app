import { Platform, useColorScheme } from "react-native";
import { useApp } from "./store";

import tokens from "./brand.json";

// Colours live in src/brand.json (shared with the website, admin and share images).
const light = tokens.light;
const dark: typeof light = tokens.dark;
export type Colors = typeof light;

export function useColors(): Colors {
  const system = useColorScheme();
  const { settings } = useApp();
  const mode = settings.theme === "system" ? system : settings.theme;
  return mode === "dark" ? dark : light;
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
