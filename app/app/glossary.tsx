import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput } from "react-native";
import { Badge, Card, H1, P, Row, Screen } from "../src/components/ui";
import { useApp } from "../src/store";
import { L } from "../src/i18n";
import { useSpeech } from "../src/lib/speech";
import { useColors, radius, space } from "../src/theme";
import { goBack } from "../src/lib/nav";

export default function Glossary() {
  const { content, premium, t, lang } = useApp();
  const tx = (v: any) => (typeof v === "string" ? v : L(v, lang));
  const c = useColors();
  const [q, setQ] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const { playing, toggle } = useSpeech(lang);
  const chapters = [...content.chapters].sort((a, b) => a.order - b.order).filter((ch) => content.glossary.some((g) => g.tag === ch.id));
  const items = content.glossary.map((g) => ({ key: String(g.id ?? tx(g.term)), tag: g.tag, term: tx(g.term), def: tx(g.def) }))
    .sort((a, b) => a.term.localeCompare(b.term, lang))
    .filter((g) => (!tag || g.tag === tag) && (!q || (g.term + " " + g.def).toLowerCase().includes(q.toLowerCase())));

  const Chip = ({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) => (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1.5, borderColor: on ? c.brand : c.border, backgroundColor: on ? c.brandSoft : c.card }}>
      <Text style={{ color: on ? c.brand : c.text, fontWeight: "600", fontSize: 14 }}>{label}</Text>
    </Pressable>
  );

  return (
    <Screen>
      <Row><Pressable onPress={() => goBack("/learn")} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("back")}><Text style={{ fontSize: 26, color: c.brand }}>‹</Text></Pressable><H1>{t("glossary")}</H1></Row>
      <TextInput value={q} onChangeText={setQ} placeholder={t("search")} placeholderTextColor={c.sub} accessibilityLabel={t("search")}
        style={{ backgroundColor: c.card, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, padding: 12, fontSize: 16, color: c.text }} />
      {chapters.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
          <Chip on={!tag} label={t("allTopics")} onPress={() => setTag(null)} />
          {chapters.map((ch) => <Chip key={ch.id} on={tag === ch.id} label={`${ch.icon ?? ""} ${L(ch.title, lang)}`} onPress={() => setTag(ch.id)} />)}
        </ScrollView>
      )}
      {premium && <Card onPress={() => router.push("/flashcards")}><Row><Text style={{ fontSize: 22 }}>🃏</Text><Text style={{ flex: 1, color: c.text, fontSize: 16, fontWeight: "700" }}>{t("flashcards")}</Text><Text style={{ color: c.brand }}>›</Text></Row></Card>}
      {items.map((g) => (
        <Card key={g.key} style={{ gap: space(1) }}>
          <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
            <Text style={{ flex: 1, fontSize: 17, fontWeight: "700", color: c.text }}>{g.term}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`${t("listen")}: ${g.term}`} hitSlop={10} onPress={() => toggle(g.key, `${g.term}. ${g.def}`)}>
              <Text style={{ color: c.brand, fontSize: 16 }}>{playing === g.key ? "■" : "🔊"}</Text>
            </Pressable>
          </Row>
          <P sub>{g.def}</P>
        </Card>
      ))}
      {!premium && <Card onPress={() => router.push("/premium")}><Row><Badge text="🔒" /><P style={{ flex: 1 }}>{(content.counts?.glossary ?? 0) - content.glossary.length > 0 ? `${(content.counts?.glossary ?? 0) - content.glossary.length} ` : ""}{t("termsPremium")}</P></Row></Card>}
    </Screen>
  );
}
