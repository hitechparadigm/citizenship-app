import { get, put } from "./db";

export interface Entitlement {
  pk: string; sk: string;
  active: boolean;
  source: "stripe" | "paypal" | "apple" | "google" | "admin";
  ref?: string;            // payment / transaction id
  grantedAt: string;
  expiresAt?: string | null; // null = lifetime
}

export async function isPremium(sub: string): Promise<boolean> {
  const e = await get<Entitlement>(`USER#${sub}`, "ENT#premium");
  if (!e?.active) return false;
  return !e.expiresAt || new Date(e.expiresAt).getTime() > Date.now();
}

export async function grantPremium(
  sub: string,
  source: Entitlement["source"],
  ref: string,
  purchase?: { amount?: string; currency?: string; email?: string },
) {
  const now = new Date().toISOString();
  await put({ pk: `USER#${sub}`, sk: "ENT#premium", active: true, source, ref, grantedAt: now, expiresAt: null });
  const record = { sub, source, ref, at: now, ...purchase };
  await put({ pk: `USER#${sub}`, sk: `PURCHASE#${now}#${ref}`, ...record });
  await put({ pk: "PURCHASES", sk: `${now}#${ref}`, ...record });
}

export async function revokePremium(sub: string, reason: string) {
  const e = await get<Entitlement>(`USER#${sub}`, "ENT#premium");
  if (!e) return;
  await put({ ...e, active: false, revokedAt: new Date().toISOString(), revokeReason: reason });
}
