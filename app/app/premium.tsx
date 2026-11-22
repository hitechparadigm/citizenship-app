import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { Button, Card, H1, P, Row, Screen } from "../src/components/ui";
import { config, demoMode } from "../src/config";
import { buyPremium, restore, storePrice, webCheckout } from "../src/lib/purchases";
import { fetchOffer, money, type Offer } from "../src/lib/pricing";
import { L } from "../src/i18n";
import { useApp } from "../src/store";
import { useColors, radius, space } from "../src/theme";

export default function Premium() {
  const { t, me, premium, content, signIn, refreshMe, lang, offer: baseOffer } = useApp();
  const { cancelled } = useLocalSearchParams<{ cancelled?: string }>();
  const c = useColors();
  const [price, setPrice] = useState(config.priceLabel);
  const [codeInput, setCodeInput] = useState("");
  const [offer, setOffer] = useState<Offer | null>(baseOffer);
  useEffect(() => { if (!offer?.code) setOffer(baseOffer); }, [baseOffer]);
  const web = Platform.OS === "web";
  const discounted = !!offer && offer.percentOff > 0;
  async function applyCode() {
    if (!codeInput.trim()) return;
    setBusy("code"); setError(null);
    const o = await fetchOffer(codeInput.trim());
    setOffer(o); setBusy(null);
    if (o.codeStatus === "invalid") setError(t("codeInvalid"));
  }
  const pay = async (provider: "stripe" | "paypal") => {
    const r = await webCheckout![provider](lang, offer?.code ?? undefined);
    if (r === "granted") await refreshMe();
  };
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(cancelled ? t("payCancelled") : null);

  useEffect(() => { if (Platform.OS !== "web" && me) storePrice().then((p) => p && setPrice(p)); }, [me]);

  const features = [
    ["📚", `${content.counts?.questions ?? content.questions.length} ${t("fQuestions")}`],
    ["⏱️", t("fExam")],
    ["📖", `${content.counts?.lessons ?? content.lessons.length} ${t("fLessons")}`],
    ["📈", t("fProgress")],
    ["🎯", t("fMistakes")],
    ["🧠", `${t("smartTest")} — ${t("smartDesc")}`],
    ["📜", t("fStories")],
    ["🃏", `${t("flashcards")} — ${t("flashDesc")}`],
    ["📴", t("fOffline")],
    ["🔄", t("fDevices")],
  ];

  async function run(kind: string, fn: () => Promise<unknown>) {
    setBusy(kind); setError(null);
    try { await fn(); } catch (e: any) { if (!e?.userCancelled) setError(e?.message ?? t("genericError")); } finally { setBusy(null); }
  }

  if (premium) {
    return <Screen><View style={{ alignItems: "center", gap: space(4), paddingTop: space(10) }}><Text style={{ fontSize: 64 }}>⭐</Text><H1>{t("thanks")}</H1><Button title={t("backHome")} onPress={() => router.replace("/")} style={{ alignSelf: "stretch" }} /></View></Screen>;
  }

  return (
    <Screen>
      <Row style={{ justifyContent: "flex-end" }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close"><Text style={{ fontSize: 24, color: c.sub }}>✕</Text></Pressable>
      </Row>
      <View style={{ alignItems: "center", gap: space(2) }}>
        <Text style={{ fontSize: 56 }}>🍁</Text>
        <H1 style={{ textAlign: "center" }}>{t("unlock")}</H1>
        {web && offer ? (
          <View style={{ alignItems: "center" }}>
            {discounted && <Text style={{ fontSize: 18, color: c.sub, textDecorationLine: "line-through" }}>{t("regularPrice")} {money(offer.basePrice, lang, offer.currency)}</Text>}
            <Row>
              <Text style={{ fontSize: 34, fontWeight: "800", color: c.brand }}>{money(offer.price, lang, offer.currency)}</Text>
              {discounted && <View style={{ backgroundColor: c.brand, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ color: "#fff", fontWeight: "900" }}>−{offer.percentOff}%</Text></View>}
            </Row>
            {offer.source === "code" && <P style={{ color: c.good }}>✓ {t("codeApplied")}: {offer.code}</P>}
          </View>
        ) : <Text style={{ fontSize: 34, fontWeight: "800", color: c.brand }}>{price}</Text>}
        <P sub>{t("oneTime")}</P>
        {offer?.description && L(offer.description, lang) ? <P style={{ textAlign: "center" }}>{L(offer.description, lang)}</P> : null}
      </View>
      <Card style={{ gap: space(3) }}>
        {features.map(([i, f]) => <Row key={f} style={{ alignItems: "flex-start" }}><Text style={{ fontSize: 20 }}>{i}</Text><P style={{ flex: 1 }}>{f}</P></Row>)}
      </Card>

      {error && <P style={{ color: c.bad, textAlign: "center" }}>{error}</P>}

      {demoMode ? (
        <P sub style={{ textAlign: "center" }}>{t("demoPay")}</P>
      ) : !me ? (
        <>
          <P sub style={{ textAlign: "center" }}>{t("signInToBuy")}</P>
          <Button title={t("signIn")} onPress={() => run("signin", signIn)} loading={busy === "signin"} />
        </>
      ) : Platform.OS === "web" ? (
        <>
          <Row>
            <TextInput value={codeInput} onChangeText={(v) => setCodeInput(v.toUpperCase())} placeholder={t("haveCode")} placeholderTextColor={c.sub}
              autoCapitalize="characters" onSubmitEditing={applyCode}
              style={{ flex: 1, borderWidth: 1, borderColor: c.border, borderRadius: radius.sm, padding: 12, fontSize: 16, color: c.text, backgroundColor: c.card }} />
            <Button kind="secondary" title={t("apply")} loading={busy === "code"} onPress={applyCode} />
          </Row>
          {(offer?.methods?.card ?? true) && <Button title={`💳 ${t("payCard")}`} loading={busy === "stripe"} onPress={() => run("stripe", () => pay("stripe"))} />}
          {(offer?.methods?.paypal ?? true) && <Button kind={(offer?.methods?.card ?? true) ? "secondary" : "primary"} title={t("payPaypal")} loading={busy === "paypal"} onPress={() => run("paypal", () => pay("paypal"))} />}
          {offer?.methods && !offer.methods.card && !offer.methods.paypal
            ? <P sub style={{ textAlign: "center" }}>{t("payComingSoon")}</P>
            : <P sub style={{ textAlign: "center", fontSize: 12 }}>{t("secureCheckout")}</P>}
        </>
      ) : (
        <>
          <Button title={`${t("buy")} · ${price}`} loading={busy === "iap"} onPress={() => run("iap", async () => { await buyPremium(); await refreshMe(); })} />
          <Button kind="ghost" title={t("restore")} loading={busy === "restore"} onPress={() => run("restore", async () => { await restore(); await refreshMe(); })} />
        </>
      )}
    </Screen>
  );
}
