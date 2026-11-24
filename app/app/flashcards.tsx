import { Redirect } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Badge, Button, H1, P, Row, Screen } from "../src/components/ui";
import { L } from "../src/i18n";
import { useSpeech } from "../src/lib/speech";
import { useApp } from "../src/store";
import { useColors, radius, space } from "../src/theme";
import { goBack } from "../src/lib/nav";

const NEW_PER_SESSION = 15;
type Card = { id: string; front: string; back: string; extra?: string; tag: string };

/** Premium flashcards: questions you missed + glossary terms, spaced out with Leitner boxes (see nextCard in quiz.ts). */
export default function Flashcards() {
  const { content, progress, premium, lang, t, recordCard } = useApp();
  const c = useColors();
  const { playing, toggle } = useSpeech(lang);
  const tx = (v: any) => (typeof v === "string" ? v : L(v, lang));

  // Build the session once: due missed questions first, then due/new glossary terms.
  const deck = useMemo<Card[]>(() => {
    const now = Date.now();
    const due = (id: string) => { const s = progress.cards?.[id]; return !s || Date.parse(s.due) <= now; };
    const missed: Card[] = content.questions
      .filter((q) => { const s = progress.stats[q.id]; return s?.lastWrongAt && (!s.lastRightAt || s.lastWrongAt > s.lastRightAt); })
      .map((q) => ({ id: `q:${q.id}`, front: L(q.prompt, lang), back: L(q.options[q.correct], lang), extra: L(q.explanation, lang), tag: t("mistakes") }))
      .filter((x) => due(x.id));
    const terms = content.glossary.map((g) => ({ id: `g:${g.id ?? tx(g.term)}`, front: tx(g.term), back: tx(g.def), tag: t("glossary") }));
    const seenDue = terms.filter((x) => progress.cards?.[x.id] && due(x.id));
    const fresh = terms.filter((x) => !progress.cards?.[x.id]).slice(0, NEW_PER_SESSION);
    return [...missed, ...seenDue, ...fresh];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const [k, setK] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (!premium) return <Redirect href="/premium" />;

  const card = deck[k];
  const answer = (knew: boolean) => { recordCard(card.id, knew); setFlipped(false); setK(k + 1); };

  return (
    <Screen>
      <Row><Pressable onPress={() => goBack("/learn")} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("back")}><Text style={{ fontSize: 26, color: c.brand }}>‹</Text></Pressable><H1>{t("flashcards")}</H1></Row>
      {!card ? (
        <View style={{ alignItems: "center", gap: space(3), paddingVertical: space(10) }}>
          <Text style={{ fontSize: 48 }}>✅</Text>
          <P style={{ textAlign: "center" }}>{t("allCaughtUp")}</P>
          <Button title={t("backHome")} onPress={() => goBack("/learn")} />
        </View>
      ) : (
        <>
          <P sub>{deck.length - k} {t("cardsDue")}</P>
          <Pressable accessibilityRole="button" accessibilityHint={t("tapToFlip")} onPress={() => setFlipped(!flipped)}
            style={{ minHeight: 280, borderRadius: radius.lg, backgroundColor: c.card, borderWidth: 1, borderColor: flipped ? c.good : c.border, padding: space(6), justifyContent: "center", gap: space(3) }}>
            <Badge text={card.tag} tone={card.id.startsWith("q:") ? "bad" : "brand"} />
            <Text style={{ fontSize: flipped ? 18 : 22, fontWeight: flipped ? "600" : "800", color: c.text, textAlign: "center", lineHeight: flipped ? 26 : 30 }}>
              {flipped ? card.back : card.front}
            </Text>
            {flipped && card.extra ? <P sub style={{ textAlign: "center", fontSize: 15 }}>{card.extra}</P> : null}
            {!flipped && <P sub style={{ textAlign: "center", fontSize: 13 }}>{t("tapToFlip")}</P>}
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => toggle(card.id + flipped, flipped ? card.back : card.front)} style={{ alignSelf: "center", padding: space(2) }}>
            <Text style={{ color: c.brand, fontWeight: "700" }}>{playing === card.id + flipped ? `■ ${t("stop")}` : `🔊 ${t("listen")}`}</Text>
          </Pressable>
          {flipped && (
            <Row>
              <Button kind="secondary" style={{ flex: 1 }} title={`↺ ${t("again")}`} onPress={() => answer(false)} />
              <Button style={{ flex: 1 }} title={`✓ ${t("knewIt")}`} onPress={() => answer(true)} />
            </Row>
          )}
        </>
      )}
    </Screen>
  );
}
