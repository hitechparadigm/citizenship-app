import { useColorScheme } from "react-native";
import { useApp } from "./store";

const light = {
  bg: "#F6F4F1", card: "#FFFFFF", text: "#1B1B1F", sub: "#5C5F66", border: "#E6E2DC",
  brand: "#C8102E", brandSoft: "#FBE7EA", onBrand: "#FFFFFF",
  good: "#1E8E5A", goodSoft: "#E3F4EC", bad: "#C62828", badSoft: "#FDECEC", gold: "#B7791F", goldSoft: "#FFF4E0",
};
const dark: typeof light = {
  bg: "#111214", card: "#1C1D21", text: "#F2F2F3", sub: "#A3A6AD", border: "#2C2E33",
  brand: "#F0455A", brandSoft: "#3A1A20", onBrand: "#FFFFFF",
  good: "#3DD68C", goodSoft: "#14352A", bad: "#FF6B6B", badSoft: "#3A1C1C", gold: "#F6C453", goldSoft: "#3A2E14",
};
export type Colors = typeof light;

export function useColors(): Colors {
  const system = useColorScheme();
  const { settings } = useApp();
  const mode = settings.theme === "system" ? system : settings.theme;
  return mode === "dark" ? dark : light;
}

export const radius = { sm: 10, md: 16, lg: 24 };
export const space = (n: number) => n * 4;
