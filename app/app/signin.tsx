// /signin — a plain front door for returning users (linked from the website header): one button, then home.
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Button, H1, P, Screen } from "../src/components/ui";
import { useApp } from "../src/store";
import { space } from "../src/theme";

export default function SignIn() {
  const { me, signIn, t } = useApp();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (me) router.replace("/"); }, [me]);
  const go = async () => {
    setBusy(true); setFailed(false);
    try { if (!(await signIn())) setFailed(true); } catch { setFailed(true); } finally { setBusy(false); }
  };
  return (
    <Screen maxWidth={520}>
      <View style={{ alignItems: "center", gap: space(4), paddingTop: space(12) }}>
        <Text style={{ fontSize: 56 }}>🍁</Text>
        <H1 style={{ textAlign: "center" }}>{t("signInTitle")}</H1>
        <P sub style={{ textAlign: "center" }}>{t("signInSub")}</P>
        <Button title={t("signIn")} loading={busy} onPress={go} style={{ alignSelf: "stretch" }} />
        {failed && <P sub style={{ textAlign: "center" }}>{t("signInRetry")}</P>}
        <Button kind="ghost" title={t("signInLater")} onPress={() => router.replace("/")} />
      </View>
    </Screen>
  );
}
