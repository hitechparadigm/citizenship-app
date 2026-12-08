import React from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextStyle, View, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { backdropStyle, gradientStyle, useColors, useScheme, radius, space } from "../theme";
import { useApp } from "../store";
import { languages } from "../i18n";
import { money } from "../lib/pricing";

/** `footer` stays pinned at the bottom (outside the scroll), for a screen's main action. */
export function Screen({ children, scroll = true, padded = true, maxWidth = 720, footer }: { children: React.ReactNode; scroll?: boolean; padded?: boolean; maxWidth?: number; footer?: React.ReactNode }) {
  const c = useColors();
  const scheme = useScheme();
  const inner = <View style={[{ width: "100%", maxWidth, alignSelf: "center" }, padded && { padding: space(4), gap: space(4) }]}>{children}</View>;
  return (
    <SafeAreaView edges={footer ? ["top", "bottom"] : ["top"]} style={{ flex: 1, backgroundColor: c.bg, ...backdropStyle(scheme) }}>
      {scroll ? <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: footer ? space(4) : space(10) }}>{inner}</ScrollView> : inner}
      {footer && (
        <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, backgroundColor: c.bg }}>
          <View style={{ width: "100%", maxWidth, alignSelf: "center", paddingHorizontal: space(4), paddingVertical: space(3), gap: space(2) }}>{footer}</View>
        </View>
      )}
    </SafeAreaView>
  );
}

export function H1({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  const c = useColors();
  return <Text accessibilityRole="header" style={[{ fontSize: 28, fontWeight: "800", color: c.text, letterSpacing: -0.5 }, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  const c = useColors();
  return <Text accessibilityRole="header" style={[{ fontSize: 19, fontWeight: "700", color: c.text }, style]}>{children}</Text>;
}
export function P({ children, sub, style }: { children: React.ReactNode; sub?: boolean; style?: TextStyle }) {
  const c = useColors();
  return <Text style={[{ fontSize: 16, lineHeight: 23, color: sub ? c.sub : c.text }, style]}>{children}</Text>;
}

/** Pressable state on web includes `hovered` (react-native-web); native never sets it. */
type PState = { pressed: boolean; hovered?: boolean };
/** A soft lift for hover on web. No transition, so it's fine with reduced motion. */
const lift = (color: string): ViewStyle => ({ shadowColor: color, shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, transform: [{ translateY: -1 }] });

export function Card({ children, onPress, style, accessibilityLabel }: { children: React.ReactNode; onPress?: () => void; style?: ViewStyle; accessibilityLabel?: string }) {
  const c = useColors();
  const base: ViewStyle = { backgroundColor: c.card, borderRadius: radius.md, padding: space(4), borderWidth: StyleSheet.hairlineWidth, borderColor: c.border };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
      style={(st) => { const { pressed, hovered } = st as PState; return [base, style, hovered && !pressed && { borderColor: c.brand, ...lift("#000") }, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]; }}>
      {children}
    </Pressable>
  );
}

export function Button({ title, onPress, kind = "primary", disabled, loading, style }: {
  title: string; onPress: () => void; kind?: "primary" | "secondary" | "ghost"; disabled?: boolean; loading?: boolean; style?: ViewStyle;
}) {
  const c = useColors();
  const bg = kind === "primary" ? c.brand : kind === "secondary" ? c.brandSoft : "transparent";
  const fg = kind === "primary" ? c.onBrand : c.brand;
  return (
    <Pressable accessibilityRole="button" disabled={disabled || loading} onPress={onPress}
      style={(st) => {
        const { pressed, hovered } = st as PState;
        const hover = hovered && !pressed && !disabled && !loading;
        return [{ minHeight: 52, borderRadius: radius.md, paddingHorizontal: space(5), alignItems: "center", justifyContent: "center", backgroundColor: bg, borderWidth: 1.5, borderColor: "transparent", opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
          kind === "primary" && gradientStyle(), style,
          hover && kind === "primary" && { opacity: 0.93, ...lift(c.brand) },
          hover && kind === "secondary" && { borderColor: c.brand },
          hover && kind === "ghost" && { backgroundColor: c.brandSoft }];
      }}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontSize: 17, fontWeight: "700" }}>{title}</Text>}
    </Pressable>
  );
}

export function Badge({ text, tone = "brand" }: { text: string; tone?: "brand" | "good" | "bad" | "gold" }) {
  const c = useColors();
  const map = { brand: [c.brandSoft, c.brand], good: [c.goodSoft, c.good], bad: [c.badSoft, c.bad], gold: [c.brandSoft, c.gold] } as const;
  const [bg, fg] = map[tone];
  return <View style={{ alignSelf: "flex-start", backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}><Text style={{ color: fg, fontSize: 13, fontWeight: "700" }}>{text}</Text></View>;
}

export function Bar({ value, tone, accessibilityLabel }: { value: number; tone?: string; accessibilityLabel?: string }) {
  const c = useColors();
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: c.border, overflow: "hidden" }} accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: "100%", backgroundColor: tone ?? c.brand, borderRadius: 4 }} />
    </View>
  );
}

/** Score circle: colour shows pass (≥75%) vs not yet. */
export function Ring({ pct, size = 96, label }: { pct: number; size?: number; label?: string }) {
  const c = useColors();
  const tone = pct >= 75 ? c.good : c.brand;
  return (
    <View accessibilityLabel={`${label ?? ""} ${pct}%`}
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 8, borderColor: tone, backgroundColor: pct >= 75 ? c.goodSoft : c.brandSoft, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size / 4, fontWeight: "800", color: c.text }}>{pct}%</Text>
      {label ? <Text style={{ fontSize: 13, color: c.sub }}>{label}</Text> : null}
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap: space(3) }, style]}>{children}</View>;
}

/** Tiny markdown: paragraphs, "- " bullets, **bold**. */
export function Markdown({ text }: { text: string }) {
  const c = useColors();
  const inline = (s: string, key: number) => (
    <Text key={key} style={{ fontSize: 17, lineHeight: 27, color: c.text }}>
      {s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") ? <Text key={i} style={{ fontWeight: "700" }}>{part.slice(2, -2)}</Text> : part.replace(/\*([^*]+)\*/g, "$1"))}
    </Text>
  );
  // Each line is its own paragraph; consecutive "- " lines form one bullet list. Blank lines are ignored.
  const blocks: string[][] = [];
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const prev = blocks[blocks.length - 1];
    if (line.startsWith("- ") && prev?.[0].startsWith("- ")) prev.push(line);
    else blocks.push([line]);
  }
  return (
    <View style={{ gap: space(3) }}>
      {blocks.map((lines, bi) => {
        if (lines[0].startsWith("- ")) {
          return <View key={bi} style={{ gap: space(1.5) }}>{lines.map((l, li) => (
            <Row key={li} style={{ alignItems: "flex-start", gap: space(2) }}><Text style={{ color: c.brand, fontSize: 17, lineHeight: 27 }}>•</Text><View style={{ flex: 1 }}>{inline(l.slice(2), li)}</View></Row>
          ))}</View>;
        }
        return inline(lines[0], bi);
      })}
    </View>
  );
}

/** One-tap EN | FR switch. Choosing a language overrides "Automatic"; Settings can switch back. */
export function LangToggle({ onDark }: { onDark?: boolean }) {
  const { lang, setSettings } = useApp();
  const c = useColors();
  const fg = onDark ? "#fff" : c.text;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Language / Langue"
      style={{ flexDirection: "row", borderRadius: 999, borderWidth: 1, borderColor: onDark ? "rgba(255,255,255,0.6)" : c.border, overflow: "hidden" }}>
      {languages.map((l) => {
        const on = l.code === lang;
        // The accessible name must contain the visible text ("EN"/"FR"), so the full language name goes after it, not instead of it.
        return (
          <Pressable key={l.code} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${l.code.toUpperCase()} ${l.label}`}
            onPress={() => setSettings({ lang: l.code })}
            style={{ paddingHorizontal: 12, paddingVertical: 6, backgroundColor: on ? (onDark ? "#fff" : c.brand) : "transparent" }}>
            <Text style={{ fontWeight: "800", fontSize: 13, color: on ? (onDark ? c.brand : c.onBrand) : fg }}>{l.code.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Sale banner (Black Friday etc.), driven by Admin → Pricing. Renders nothing when no sale is live. */
export function SaleBanner({ onPress }: { onPress: () => void }) {
  const { offer, lang, t, premium } = useApp();
  const c = useColors();
  if (premium || !offer?.sale) return null;
  const L = (v?: { en?: string; fr?: string }) => (v ? (v as any)[lang] || v.en || "" : "");
  const salePrice = Math.round(offer.basePrice * (1 - offer.sale.percentOff / 100) * 100) / 100;
  const ends = offer.sale.endsAt ? new Date(offer.sale.endsAt).toLocaleDateString(`${lang}-CA`, { month: "long", day: "numeric" }) : null;
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => ({ backgroundColor: "#111", borderRadius: radius.lg, padding: space(4), gap: space(2), opacity: pressed ? 0.9 : 1 })}>
      <Row style={{ justifyContent: "space-between" }}>
        <Text style={{ color: "#fff", fontSize: 20, fontWeight: "900", flex: 1 }}>{L(offer.sale.title) || `−${offer.sale.percentOff}%`}</Text>
        <View style={{ backgroundColor: c.brand, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text style={{ color: "#fff", fontWeight: "900" }}>−{offer.sale.percentOff}% {t("off")}</Text>
        </View>
      </Row>
      {L(offer.sale.message) ? <Text style={{ color: "#ddd", fontSize: 15, lineHeight: 21 }}>{L(offer.sale.message)}</Text> : null}
      <Row>
        <Text style={{ color: "#999", fontSize: 16, textDecorationLine: "line-through" }}>{money(offer.basePrice, lang, offer.currency)}</Text>
        <Text style={{ color: "#fff", fontSize: 24, fontWeight: "900" }}>{money(salePrice, lang, offer.currency)}</Text>
        {ends ? <Text style={{ color: "#bbb", fontSize: 13, marginLeft: "auto" }}>{t("endsOn")} {ends}</Text> : null}
      </Row>
      <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>{t("unlockNow")} →</Text>
    </Pressable>
  );
}
