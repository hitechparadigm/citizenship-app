// Cognito managed login (Hosted UI) with Authorization Code + PKCE.
// Works on web (popup/redirect to /auth) and native (in-app browser, truenorthpass:// scheme).
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { config } from "../config";
import { load, save } from "./storage";

WebBrowser.maybeCompleteAuthSession();

export interface Tokens { idToken: string; refreshToken?: string; expiresAt: number }
const KEY = "auth.tokens";

const discovery: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: `${config.authDomain}/oauth2/authorize`,
  tokenEndpoint: `${config.authDomain}/oauth2/token`,
  revocationEndpoint: `${config.authDomain}/oauth2/revoke`,
  endSessionEndpoint: `${config.authDomain}/logout`,
};

export const redirectUri = AuthSession.makeRedirectUri({ scheme: "truenorthpass", path: "auth" });

function fromResponse(r: AuthSession.TokenResponse, prevRefresh?: string): Tokens {
  return {
    idToken: r.idToken!,
    refreshToken: r.refreshToken ?? prevRefresh,
    expiresAt: Date.now() + (r.expiresIn ?? 3600) * 1000,
  };
}

export async function signIn(lang: string = "en", retried = false): Promise<Tokens | null> {
  const request = new AuthSession.AuthRequest({
    clientId: config.clientId,
    scopes: ["openid", "email", "profile"],
    redirectUri,
    usePKCE: true,
    extraParams: { lang },          // Cognito managed login supports en, fr, …
  });
  const result = await request.promptAsync(discovery);
  // First Google/Facebook sign-in for an email that already has an account: Cognito links the two
  // (pre sign-up trigger) and then reports "Already found an entry for username". A second try signs in.
  const err = result.type === "error" ? `${result.params?.error_description ?? ""} ${result.error?.message ?? ""}` : "";
  if (!retried && /already found an entry/i.test(err)) return signIn(lang, true);
  if (result.type !== "success") return null;
  const res = await AuthSession.exchangeCodeAsync(
    { clientId: config.clientId, code: result.params.code, redirectUri, extraParams: { code_verifier: request.codeVerifier! } },
    discovery,
  );
  const tokens = fromResponse(res);
  await save(KEY, tokens);
  return tokens;
}

/** Returns a valid ID token, refreshing it if needed; null when signed out. */
export async function getIdToken(): Promise<string | null> {
  const t = await load<Tokens | null>(KEY, null);
  if (!t) return null;
  if (t.expiresAt - Date.now() > 60_000) return t.idToken;
  if (!t.refreshToken) return null;
  try {
    const res = await AuthSession.refreshAsync({ clientId: config.clientId, refreshToken: t.refreshToken }, discovery);
    const next = fromResponse(res, t.refreshToken);
    await save(KEY, next);
    return next.idToken;
  } catch (e: any) {
    // Only a refusal ends the session (token revoked or expired, account deleted). A network or server hiccup must not
    // destroy a 90-day refresh token: keep it and try again on the next call.
    if (/invalid_grant|invalid_token|invalid_client|unauthorized_client|access_denied/i.test(String(e?.code ?? e?.message ?? ""))) await save(KEY, null);
    return null;
  }
}

export async function signOut() {
  const t = await load<Tokens | null>(KEY, null);
  await save(KEY, null);
  if (t?.refreshToken) {
    AuthSession.revokeAsync({ clientId: config.clientId, token: t.refreshToken, tokenTypeHint: AuthSession.TokenTypeHint.RefreshToken }, discovery).catch(() => {});
  }
}

/** Decode JWT payload (no verification — server verifies). */
export function decode(idToken: string): Record<string, any> {
  const part = idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const json = typeof atob === "function" ? atob(part) : Buffer.from(part, "base64").toString("utf8");
  return JSON.parse(decodeURIComponent(escape(json)));
}
