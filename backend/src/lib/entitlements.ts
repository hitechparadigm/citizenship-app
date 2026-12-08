import { createHash } from "node:crypto";
import { del, get, put, putIfAbsent } from "./db";
import { bump, userSrc } from "./attribution";

/** Premium lasts 12 months from purchase. Buying again extends it from the current end date. */
export const PREMIUM_DAYS = 365;
/** Renewal opens this many days before Premium ends. */
export const RENEW_WINDOW_DAYS = 30;

export interface Entitlement {
  pk: string; sk: string;
  active: boolean;
  source: "stripe" | "paypal" | "apple" | "google" | "admin" | "trial";
  ref?: string;            // payment / transaction id
  grantedAt: string;
  expiresAt?: string | null; // null = no end date (older grants)
}

export async function getEntitlement(sub: string): Promise<{ active: boolean; expiresAt: string | null; trial: boolean }> {
  const e = await get<Entitlement>(`USER#${sub}`, "ENT#premium");
  const trial = e?.source === "trial";
  if (!e?.active) return { active: false, expiresAt: e?.expiresAt ?? null, trial };
  const active = !e.expiresAt || new Date(e.expiresAt).getTime() > Date.now();
  return { active, expiresAt: e.expiresAt ?? null, trial };
}

export async function isPremium(sub: string): Promise<boolean> {
  return (await getEntitlement(sub)).active;
}

/** True when the user already has Premium that is not close to ending (so a new purchase is not needed). */
export async function blocksPurchase(sub: string): Promise<boolean> {
  const e = await getEntitlement(sub);
  if (!e.active || e.trial) return false; // a trial never blocks buying the real thing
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
  // The reference is claimed first with a conditional write, so two deliveries of the same payment (a webhook retry racing
  // the browser's return) can't both grant it. If granting fails, the claim is removed so the retry can succeed.
  const now = new Date();
  const claimed = await putIfAbsent({ pk: "PAYREF", sk: `${source}#${ref}`, sub, at: now.toISOString() });
  if (!claimed) return { expiresAt: (await get<{ expiresAt?: string }>("PAYREF", `${source}#${ref}`))?.expiresAt ?? null, fresh: false };
  try {
  const current = await getEntitlement(sub);
  // Paid time adds to paid time; buying during a free trial starts the 12 months now (the trial days are not added on).
  const from = current.active && !current.trial && current.expiresAt && new Date(current.expiresAt) > now ? new Date(current.expiresAt) : now;
  const expiresAt = new Date(from.getTime() + PREMIUM_DAYS * 86_400_000).toISOString();
  const at = now.toISOString();
  await put({ pk: `USER#${sub}`, sk: "ENT#premium", active: true, source, ref, grantedAt: at, expiresAt });
  const record = { sub, source, ref, at, expiresAt, ...purchase };
  await put({ pk: `USER#${sub}`, sk: `PURCHASE#${at}#${ref}`, ...record });
  await put({ pk: "PURCHASES", sk: `${at}#${ref}`, ...record });
  await put({ pk: "PAYREF", sk: `${source}#${ref}`, sub, expiresAt, at });
  const src = await userSrc(sub);
  const cents = Math.round(Number(purchase?.amount ?? 0) * 100) || 0;
  await bump(src, cents > 0 ? { purchases: 1, revenueCents: cents } : { codes: 1 });
  return { expiresAt, fresh: true };
  } catch (e) {
    await del("PAYREF", `${source}#${ref}`);
    throw e;
  }
}

/** One free trial per account, and per email address (kept after an account is deleted, as a hash only). */
const emailKey = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
/** The address as the mail system sees it: "Jo.Smith+tnp@Gmail.com" and "josmith@googlemail.com" are the same inbox, so one
 *  trial each cannot be multiplied with aliases. */
export function canonicalEmail(email: string): string {
  const [rawLocal, rawDomain = ""] = email.trim().toLowerCase().split("@");
  let domain = rawDomain === "googlemail.com" ? "gmail.com" : rawDomain;
  let local = rawLocal.split("+")[0];
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return `${local}@${domain}`;
}

export async function trialUsed(sub: string, email?: string): Promise<boolean> {
  if (await get(`USER#${sub}`, "TRIAL")) return true;
  if (await get(`USER#${sub}`, "ENT#premium")) return true; // has had Premium (paid, code or trial) before
  return !!email && (!!(await get("TRIALEMAIL", emailKey(email))) || !!(await get("TRIALEMAIL", emailKey(canonicalEmail(email)))));
}

export async function startTrial(sub: string, days: number, email?: string) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + days * 86_400_000).toISOString();
  const at = now.toISOString();
  const src = await userSrc(sub);
  await put({ pk: `USER#${sub}`, sk: "ENT#premium", active: true, source: "trial", ref: `trial-${at}`, grantedAt: at, expiresAt });
  await put({ pk: `USER#${sub}`, sk: "TRIAL", at, expiresAt, days });
  if (email) {
    await put({ pk: "TRIALEMAIL", sk: emailKey(email), at });
    await put({ pk: "TRIALEMAIL", sk: emailKey(canonicalEmail(email)), at });
  }
  await put({ pk: "TRIALS", sk: `${at}#${sub}`, sub, at, expiresAt, days, src });
  await bump(src, { trials: 1 });
  return { expiresAt };
}

export async function revokePremium(sub: string, reason: string) {
  const e = await get<Entitlement>(`USER#${sub}`, "ENT#premium");
  if (!e) return;
  await put({ ...e, active: false, revokedAt: new Date().toISOString(), revokeReason: reason });
}

/** Ends the entitlement that one specific payment granted — never just whatever entitlement the sub holds now. A
 *  refund or dispute names a payment reference (Stripe's payment intent, PayPal's capture id), so a stale or
 *  already-superseded payment (replaced since by a trial, an admin grant or a later purchase) changes nothing, and a
 *  second delivery of the same event finds the entitlement already revoked and writes nothing more. */
export async function revokePremiumForPayment(source: Entitlement["source"], ref: string, reason: string) {
  const payref = await get<{ sub: string }>("PAYREF", `${source}#${ref}`);
  if (!payref?.sub) return; // unknown payment reference
  const e = await get<Entitlement>(`USER#${payref.sub}`, "ENT#premium");
  if (!e || e.source !== source || e.ref !== ref) return; // a later grant replaced this one
  if (!e.active) return; // already revoked (idempotent)
  await put({ ...e, active: false, revokedAt: new Date().toISOString(), revokeReason: reason });
}
