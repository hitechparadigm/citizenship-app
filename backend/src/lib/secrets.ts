import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";

export interface Secrets {
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_ID?: string;   // no longer used: amounts come from Admin → Pricing
  PAYPAL_CLIENT_ID?: string;
  PAYPAL_SECRET?: string;
  PAYPAL_ENV?: "sandbox" | "live";
  PAYPAL_WEBHOOK_ID?: string; // from the PayPal developer dashboard; verifies PAYMENT.CAPTURE.REFUNDED/REVERSED webhooks
  REVENUECAT_WEBHOOK_AUTH?: string;
  ANTHROPIC_API_KEY?: string; // AI coach (lib/llm.ts). Added by hand in the console; not in the CDK template.
}

let cache: { at: number; value: Secrets } | undefined;
const sm = new SecretsManagerClient({});

/** Payment secrets live in one Secrets Manager JSON secret; cached for 5 minutes. */
export async function secrets(): Promise<Secrets> {
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.value;
  const r = await sm.send(new GetSecretValueCommand({ SecretId: process.env.SECRET_ARN! }));
  // Strip a leading byte-order mark: a secret written from PowerShell (e.g. Set-Content -Encoding utf8) can carry
  // one, and JSON.parse rejects it outright (issue #83) — every key then silently reads as missing. The SDK hands
  // back the BOM bytes (EF BB BF) already mis-decoded as three separate Latin-1 characters (U+00EF U+00BB U+00BF,
  // "ï»¿"), not the single U+FEFF code point, so both forms are stripped.
  const value = JSON.parse((r.SecretString || "{}").replace(/^[\uFEFF\u00EF\u00BB\u00BF]+/, "")) as Secrets;
  cache = { at: Date.now(), value };
  return value;
}
