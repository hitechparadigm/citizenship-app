// OAuth redirect target (truenorthpass://auth on native, /auth on web).
// expo-auth-session completes the popup/redirect; we just bounce home.
import { Redirect } from "expo-router";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

export default function AuthCallback() {
  return <Redirect href="/" />;
}
