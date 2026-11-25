import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, H1, P, Row } from "../src/components/ui";
import { demoMode } from "../src/config";
import { L } from "../src/i18n";
import { ApiError, api } from "../src/lib/api";
import { useApp } from "../src/store";
import { useColors, radius, space } from "../src/theme";
import { goBack } from "../src/lib/nav";

type Msg = { role: "user" | "assistant"; text: string };
type Allowance = { left: number; limit: number; per: "day" | "total"; premium: boolean };

/** AI study coach. Answers only from our study material (see backend/src/routes/coach.ts). Opened from the Learn tab or a quiz answer. */
export default function Coach() {
  const { questionId, ids } = useLocalSearchParams<{ questionId?: string; ids?: string }>();
  // "Explain my mistakes" from a test's results: up to 10 question ids.
  const reviewIds = (ids ?? "").split(",").filter(Boolean).slice(0, 10);
  const { me, signIn, lang, t, content } = useApp();
  const c = useColors();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [allow, setAllow] = useState<Allowance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);
  const q = questionId ? content.questions.find((x) => x.id === questionId) : undefined;

  useEffect(() => {
    if (!me || demoMode) return;
    api<Allowance>("/coach", { auth: true }).then(setAllow).catch(() => setError(t("coachUnavailable")));
  }, [me, t]);
  useEffect(() => { if (!input && !msgs.length) { if (reviewIds.length) setInput(t("coachExplainAsk")); else if (q) setInput(t("coachAboutQ")); } }, [q, t, ids]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(text = input) {
    const clean = text.trim();
    if (!clean || busy) return;
    const next: Msg[] = [...msgs, { role: "user", text: clean }];
    setMsgs(next); setInput(""); setBusy(true); setError(null);
    try {
      const r = await api<{ reply: string } & Allowance>("/coach", { method: "POST", auth: true, body: { messages: next, lang, questionId, questionIds: reviewIds } });
      setMsgs([...next, { role: "assistant", text: r.reply }]);
      setAllow({ left: r.left, limit: r.limit, per: r.per, premium: r.premium });
    } catch (e) {
      setMsgs(msgs); setInput(clean); // give the question back so nothing is lost
      if (e instanceof ApiError && e.status === 429) setAllow((a) => (a ? { ...a, left: 0 } : a));
      else setError(e instanceof ApiError && e.status !== 503 ? e.message : t("coachUnavailable"));
    } finally {
      setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    }
  }

  const out = allow && allow.left <= 0;
  const Bubble = ({ m }: { m: Msg }) => (
    <View style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "88%", backgroundColor: m.role === "user" ? c.brand : c.card,
      borderRadius: radius.md, borderWidth: m.role === "user" ? 0 : 1, borderColor: c.border, paddingVertical: space(3), paddingHorizontal: space(4) }}>
      <Text selectable style={{ color: m.role === "user" ? c.onBrand : c.text, fontSize: 16, lineHeight: 23 }}>{m.text}</Text>
    </View>
  );

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, width: "100%", maxWidth: 720, alignSelf: "center" }}>
        <Row style={{ padding: space(4), paddingBottom: space(2) }}>
          <Pressable onPress={() => goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("back")}><Text style={{ fontSize: 26, color: c.brand }}>‹</Text></Pressable>
          <H1 style={{ flex: 1, fontSize: 24 }}>💬 {t("coach")}</H1>
          {allow && <Text style={{ color: c.sub, fontSize: 13 }}>{allow.left} {allow.per === "day" ? t("coachLeftDay") : t("coachLeftFree")}</Text>}
        </Row>

        <ScrollView ref={scroll} contentContainerStyle={{ padding: space(4), gap: space(3) }}>
          {q && (
            <View style={{ backgroundColor: c.brandSoft, borderRadius: radius.md, padding: space(3), gap: 4 }}>
              <Text style={{ color: c.brand, fontWeight: "700", fontSize: 13 }}>{t("question")}</Text>
              <Text style={{ color: c.text }}>{L(q.prompt, lang)}</Text>
              <Text style={{ color: c.good, fontWeight: "700" }}>✓ {L(q.options[q.correct], lang)}</Text>
            </View>
          )}
          {reviewIds.length > 0 && !msgs.length && (
            <View style={{ backgroundColor: c.brandSoft, borderRadius: radius.md, padding: space(3) }}>
              <Text style={{ color: c.brand, fontWeight: "700" }}>{(reviewIds.length === 1 ? t("coachExplain1") : t("coachExplain").replace("{n}", String(reviewIds.length)))}</Text>
            </View>
          )}
          {!msgs.length && <P sub>{t("coachIntro")}</P>}
          {!msgs.length && !q && me && !out && [t("coachS1"), t("coachS2"), t("coachS3")].map((s) => (
            <Pressable key={s} accessibilityRole="button" onPress={() => send(s)}
              style={{ borderWidth: 1.5, borderColor: c.border, borderRadius: radius.md, padding: space(3), backgroundColor: c.card }}>
              <Text style={{ color: c.text }}>💡 {s}</Text>
            </Pressable>
          ))}
          {msgs.map((m, k) => <Bubble key={k} m={m} />)}
          {busy && <Row><ActivityIndicator color={c.brand} /><Text style={{ color: c.sub }}>{t("coachThinking")}</Text></Row>}
          {error && <P style={{ color: c.bad }}>{error}</P>}
          {out && (
            <View style={{ gap: space(2), backgroundColor: c.card, borderRadius: radius.md, padding: space(4), borderWidth: 1, borderColor: c.border }}>
              <P>{allow!.premium ? t("coachLimitDay") : t("coachLimitFree")}</P>
              {!allow!.premium && <Button title={t("unlock")} onPress={() => router.push("/premium")} />}
            </View>
          )}
        </ScrollView>

        <View style={{ padding: space(4), paddingTop: space(2), gap: space(2), borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg }}>
          {demoMode ? <P sub>{t("coachUnavailable")}</P> : !me ? (
            <>
              <P>{reviewIds.length ? t("coachExplainSignIn") : t("coachSignIn")}</P>
              <Button title={t("signIn")} onPress={signIn} />
            </>
          ) : (
            <Row style={{ alignItems: "flex-end" }}>
              <TextInput value={input} onChangeText={setInput} placeholder={t("coachPlaceholder")} placeholderTextColor={c.sub} multiline maxLength={600}
                editable={!busy && !out} accessibilityLabel={t("coachPlaceholder")} onSubmitEditing={() => send()}
                style={{ flex: 1, maxHeight: 120, minHeight: 48, backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: c.text }} />
              <Button title={t("send")} onPress={() => send()} disabled={!input.trim() || busy || !!out} style={{ paddingHorizontal: space(4) }} />
            </Row>
          )}
          <Text style={{ color: c.sub, fontSize: 13, textAlign: "center" }}>{t("coachDisclaimer")}</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
