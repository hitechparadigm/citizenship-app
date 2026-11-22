import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";

export interface Secrets {
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_ID?: string;   // no longer used: amounts come from Admin → Pricing
  PAYPAL_CLIENT_ID?: string;
  PAYPAL_SECRET?: string;
  PAYPAL_ENV?: "sandbox" | "live";
  REVENUECAT_WEBHOOK_AUTH?: string;
}

let cache: { at: number; value: Secrets } | undefined;
const sm = new SecretsManagerClient({});

/** Payment secrets live in one Secrets Manager JSON secret; cached for 5 minutes. */
export async function secrets(): Promise<Secrets> {
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.value;
  const r = await sm.send(new GetSecretValueCommand({ SecretId: process.env.SECRET_ARN! }));
  const value = JSON.parse(r.SecretString || "{}") as Secrets;
  cache = { at: Date.now(), value };
  return value;
}
