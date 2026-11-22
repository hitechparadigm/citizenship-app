import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, TextInput } from "react-native";
import { Badge, Card, H1, P, Row, Screen } from "../src/components/ui";
import { useApp } from "../src/store";
import { useColors, radius } from "../src/theme";

export default function Glossary() {
  const { content, premium, t } = useApp();
  const c = useColors();
  const [q, setQ] = useState("");
  const items = [...content.glossary].sort((a, b) => a.term.localeCompare(b.term))
    .filter((g) => !q || (g.term + g.def).toLowerCase().includes(q.toLowerCase()));
  return (
    <Screen>
      <Row><Pressable onPress={() => router.back()} hitSlop={12}><Text style={{ fontSize: 26, color: c.brand }}>‹</Text></Pressable><H1>{t("glossary")}</H1></Row>
      <TextInput value={q} onChangeText={setQ} placeholder="Search…" placeholderTextColor={c.sub}
        style={{ backgroundColor: c.card, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, padding: 12, fontSize: 16, color: c.text }} />
      {items.map((g) => <Card key={g.term}><Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>{g.term}</Text><P sub>{g.def}</P></Card>)}
      {!premium && <Card onPress={() => router.push("/premium")}><Row><Badge text="🔒" /><P style={{ flex: 1 }}>{content.counts?.glossary ?? ""} terms with Premium</P></Row></Card>}
    </Screen>
  );
}
