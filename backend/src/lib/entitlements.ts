import { get, put } from "./db";

/** Premium lasts 12 months from purchase. Buying again extends it from the current end date. */
export const PREMIUM_DAYS = 365;
/** Renewal opens this many days before Premium ends. */
export const RENEW_WINDOW_DAYS = 30;

export interface Entitlement {
  pk: string; sk: string;
  active: boolean;
  source: "stripe" | "paypal" | "apple" | "google" | "admin";
  ref?: string;            // payment / transaction id
  grantedAt: string;
  expiresAt?: string | null; // null = no end date (older grants)
}

export async function getEntitlement(sub: string): Promise<{ active: boolean; expiresAt: string | null }> {
  const e = await get<Entitlement>(`USER#${sub}`, "ENT#premium");
  if (!e?.active) return { active: false, expiresAt: e?.expiresAt ?? null };
  const active = !e.expiresAt || new Date(e.expiresAt).getTime() > Date.now();
  return { active, expiresAt: e.expiresAt ?? null };
}

export async function isPremium(sub: string): Promise<boolean> {
  return (await getEntitlement(sub)).active;
}

/** True when the user already has Premium that is not close to ending (so a new purchase is not needed). */
export async function blocksPurchase(sub: string): Promise<boolean> {
  const e = await getEntitlement(sub);
  if (!e.active) return false;
  if (!e.expiresAt) return true;
  return new Date(e.expiresAt).getTime() - Date.now() > RENEW_WINDOW_DAYS * 86_400_000;
}

export async function grantPremium(
  sub: string,
  source: Entitlement["source"],
  ref: string,
  purchase?: { amount?: string; currency?: string; email?: string },
) {
  // Idempotent per payment: webhook retries and page refreshes must not add another 12 months.
  const once = await get<{ expiresAt: string }>("PAYREF", `${source}#${ref}`);
  if (once) return { expiresAt: once.expiresAt, fresh: false };
  const now = new Date();
  const current = await getEntitlement(sub);
  const from = current.active && current.expiresAt && new Date(current.expiresAt) > now ? new Date(current.expiresAt) : now;
  const expiresAt = new Date(from.getTime() + PREMIUM_DAYS * 86_400_000).toISOString();
  const at = now.toISOString();
  await put({ pk: `USER#${sub}`, sk: "ENT#premium", active: true, source, ref, grantedAt: at, expiresAt });
  const record = { sub, source, ref, at, expiresAt, ...purchase };
  await put({ pk: `USER#${sub}`, sk: `PURCHASE#${at}#${ref}`, ...record });
  await put({ pk: "PURCHASES", sk: `${at}#${ref}`, ...record });
  await put({ pk: "PAYREF", sk: `${source}#${ref}`, sub, expiresAt, at });
  return { expiresAt, fresh: true };
}

export async function revokePremium(sub: string, reason: string) {
  const e = await get<Entitlement>(`USER#${sub}`, "ENT#premium");
  if (!e) return;
  await put({ ...e, active: false, revokedAt: new Date().toISOString(), revokeReason: reason });
}
