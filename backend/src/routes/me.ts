import { CognitoIdentityProviderClient, AdminDeleteUserCommand } from "@aws-sdk/client-cognito-identity-provider";
import { get, put, deletePartition, del } from "../lib/db";
import { premiumHere, removeDevice } from "../lib/devices";
import { bump, cleanSrc } from "../lib/attribution";
import { startTrial, trialUsed } from "../lib/entitlements";
import { getPricing } from "../lib/pricing";
import { Event, HttpError, body, claims, json, userId } from "../lib/http";

const cognito = new CognitoIdentityProviderClient({});

export async function getMe(ev: Event) {
  const sub = userId(ev);
  const c = claims(ev)!;
  const profile = await get(`USER#${sub}`, "PROFILE");
  if (!profile) {
    // First time we see this account: remember which channel brought them (?src= on the link they first opened).
    const now = new Date().toISOString();
    const src = cleanSrc(ev.queryStringParameters?.src) ?? undefined;
    await put({ pk: `USER#${sub}`, sk: "PROFILE", email: c.email, createdAt: now, src });
    await put({ pk: "USERS", sk: sub, email: c.email, createdAt: now, src });
    await bump(src, { signups: 1 });
  }
  const p = await premiumHere(ev, sub);
  const trialDays = (await getPricing()).trialDays ?? 0;
  return json(200, {
    sub, email: c.email, admin: String(c["cognito:groups"] ?? "").replace(/[\[\]]/g, "").split(/[\s,]+/).includes("admin"),
    premium: p.premium, entitled: p.entitled, premiumUntil: p.expiresAt, trial: p.trial && p.entitled, deviceLimit: p.deviceLimit, devices: p.devices,
    // Offer the free trial only to accounts that have never had Premium or a trial.
    trialDays: trialDays > 0 && !(await trialUsed(sub, c.email as string | undefined)) ? trialDays : 0,
  });
}

/** Starts the free Premium trial (once per account and email). */
export async function postTrial(ev: Event) {
  const sub = userId(ev);
  const email = claims(ev)?.email as string | undefined;
  const days = (await getPricing()).trialDays ?? 0;
  if (days <= 0) throw new HttpError(404, "No trial available");
  if (await trialUsed(sub, email)) throw new HttpError(409, "Trial already used");
  await startTrial(sub, days, email);
  return getMe(ev);
}

/** Removes one of the user's devices (to make room on a new one, or to sign a lost device out of Premium). */
export async function deleteDevice(ev: Event, id: string) {
  const sub = userId(ev);
  await removeDevice(ev, sub, decodeURIComponent(id));
  return getMe(ev);
}

/** Progress is a single document per user, merged client-side (last-write-wins per field). Premium only. */
export async function getProgress(ev: Event) {
  const sub = userId(ev);
  if (!(await premiumHere(ev, sub)).premium) throw new HttpError(402, "Premium required");
  const p = await get(`USER#${sub}`, "PROGRESS");
  return json(200, p?.data ?? null);
}

export async function putProgress(ev: Event) {
  const sub = userId(ev);
  if (!(await premiumHere(ev, sub)).premium) throw new HttpError(402, "Premium required");
  const data = body(ev);
  const size = JSON.stringify(data).length;
  if (size > 300_000) throw new HttpError(413, "Progress too large");
  await put({ pk: `USER#${sub}`, sk: "PROGRESS", data, updatedAt: new Date().toISOString() });
  return json(200, { ok: true });
}

/** Account deletion (required by Apple App Store guideline 5.1.1(v)). Purchase records in the PURCHASES ledger are kept for accounting. */
export async function deleteMe(ev: Event) {
  const sub = userId(ev);
  const username = String(claims(ev)?.username ?? claims(ev)?.["cognito:username"] ?? sub);
  await deletePartition(`USER#${sub}`);
  await del("USERS", sub);
  await del("FLAGS", sub);
  await cognito.send(new AdminDeleteUserCommand({ UserPoolId: process.env.USER_POOL_ID!, Username: username }));
  return json(200, { deleted: true });
}
