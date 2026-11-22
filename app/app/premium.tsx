import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Button, Card, H1, P, Row, Screen } from "../src/components/ui";
import { config, demoMode } from "../src/config";
import { buyPremium, restore, storePrice, webCheckout } from "../src/lib/purchases";
import { useApp } from "../src/store";
import { useColors, space } from "../src/theme";

export default function Premium() {
  const { t, me, premium, content, signIn, refreshMe, lang } = useApp();
  const { cancelled } = useLocalSearchParams<{ cancelled?: string }>();
  const c = useColors();
  const [price, setPrice] = useState(config.priceLabel);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(cancelled ? "Payment cancelled." : null);

  useEffect(() => { if (Platform.OS !== "web" && me) storePrice().then((p) => p && setPrice(p)); }, [me]);

  const features = [
    ["📚", `${content.counts?.questions ?? content.questions.length}+ practice questions with explanations`],
    ["⏱️", "Unlimited exam simulations (20 questions, 45 min)"],
    ["📖", `${content.counts?.lessons ?? content.lessons.length} lessons across every chapter, with audio`],
    ["📈", "Progress tracking & test-readiness score"],
    ["🎯", "Smart review of your mistakes"],
    ["📴", "Offline mode · dark mode · reminders"],
    ["🔄", "One purchase works on web, iPhone and Android"],
  ];

  async function run(kind: string, fn: () => Promise<unknown>) {
    setBusy(kind); setError(null);
    try { await fn(); } catch (e: any) { if (!e?.userCancelled) setError(e?.message ?? "Something went wrong"); } finally { setBusy(null); }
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
        <Text style={{ fontSize: 34, fontWeight: "800", color: c.brand }}>{price}</Text>
        <P sub>{t("oneTime")}</P>
      </View>
      <Card style={{ gap: space(3) }}>
        {features.map(([i, f]) => <Row key={f} style={{ alignItems: "flex-start" }}><Text style={{ fontSize: 20 }}>{i}</Text><P style={{ flex: 1 }}>{f}</P></Row>)}
      </Card>

      {error && <P style={{ color: c.bad, textAlign: "center" }}>{error}</P>}

      {demoMode ? (
        <P sub style={{ textAlign: "center" }}>Payments are disabled in demo mode. Configure the backend (README) to enable Stripe, PayPal and in-app purchases.</P>
      ) : !me ? (
        <>
          <P sub style={{ textAlign: "center" }}>{t("signInToBuy")}</P>
          <Button title={t("signIn")} onPress={() => run("signin", signIn)} loading={busy === "signin"} />
        </>
      ) : Platform.OS === "web" ? (
        <>
          <Button title={`💳 ${t("payCard")}`} loading={busy === "stripe"} onPress={() => run("stripe", () => webCheckout!.stripe(lang))} />
          <Button kind="secondary" title={t("payPaypal")} loading={busy === "paypal"} onPress={() => run("paypal", () => webCheckout!.paypal(lang))} />
          <P sub style={{ textAlign: "center", fontSize: 12 }}>Secure checkout by Stripe or PayPal. Apple Pay and Google Pay available at checkout.</P>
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
