// Return page for web checkout. Stripe: the webhook grants premium (we poll /me).
// PayPal: the order is captured here (PayPal appends ?token=<ORDER_ID>).
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Button, H1, P, Screen } from "../../src/components/ui";
import { webCheckout } from "../../src/lib/purchases";
import { useApp } from "../../src/store";
import { useColors, space } from "../../src/theme";

export default function PurchaseSuccess() {
  const { provider, token } = useLocalSearchParams<{ provider?: string; token?: string }>();
  const { refreshMe, t } = useApp();
  const c = useColors();
  const [state, setState] = useState<"working" | "ok" | "error">("working");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (provider === "paypal" && token && webCheckout) await webCheckout.capturePaypal(token);
        for (let i = 0; i < 10 && alive; i++) {          // webhook may take a few seconds
          const m = await refreshMe();
          if (m?.premium) { setState("ok"); return; }
          await new Promise((r) => setTimeout(r, 2000));
        }
        if (alive) setState("error");
      } catch { if (alive) setState("error"); }
    })();
    return () => { alive = false; };
  }, [provider, token, refreshMe]);

  return (
    <Screen>
      <View style={{ alignItems: "center", gap: space(4), paddingTop: space(12) }}>
        {state === "working" && <><ActivityIndicator size="large" color={c.brand} /><P>{t("processing")}</P></>}
        {state === "ok" && <><Text style={{ fontSize: 64 }}>⭐</Text><H1>{t("thanks")}</H1><Button title={t("start")} onPress={() => router.replace("/")} style={{ alignSelf: "stretch" }} /></>}
        {state === "error" && <><H1>Almost there</H1><P sub style={{ textAlign: "center" }}>We couldn't confirm your payment yet. If you were charged, it will appear shortly — refresh this page or contact support.</P><Button title={t("backHome")} onPress={() => router.replace("/")} style={{ alignSelf: "stretch" }} /></>}
      </View>
    </Screen>
  );
}
