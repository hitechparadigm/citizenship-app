import { CognitoIdentityProviderClient, AdminDeleteUserCommand } from "@aws-sdk/client-cognito-identity-provider";
import { get, put, deletePartition, del, putSpaced } from "../lib/db";
import { assertActive, markDeleted } from "../lib/account";
import { premiumHere, removeDevice } from "../lib/devices";
import { bump, cleanSrc } from "../lib/attribution";
import { startTrial, trialUsed } from "../lib/entitlements";
import { getPricing } from "../lib/pricing";
import { Event, HttpError, body, claims, json, userId, verifiedEmail } from "../lib/http";

const cognito = new CognitoIdentityProviderClient({});

export async function getMe(ev: Event) {
  const sub = userId(ev);
  await assertActive(sub);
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
    trialDays: trialDays > 0 && (await trialAvailable(ev, sub)) ? trialDays : 0,
  });
}

/** Starts the free Premium trial (once per account and email). */
/** A trial is offered only to a verified email address that has not had one (see verifiedEmail in lib/http.ts). */
async function trialAvailable(ev: Event, sub: string) {
  try { return !(await trialUsed(sub, verifiedEmail(ev))); } catch { return false; }
}
export async function postTrial(ev: Event) {
  const sub = userId(ev);
  await assertActive(sub);
  const email = verifiedEmail(ev); // 403 unless an ID token with a verified email: one trial per inbox can't be dodged with an unverified address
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
  // A fully studied profile is about 180 KB; DynamoDB items stop at 400 KB. The default cap in body() is for
  // ordinary small requests, so this route needs a bigger one; the 250,000-byte check below still applies on top.
  const data = body(ev, 300_000);
  // Bytes, not characters.
  if (Buffer.byteLength(JSON.stringify(data)) > 250_000) throw new HttpError(413, "Progress too large");
  // At most one save a second per account: the app sends the whole profile each time, so a skipped save is covered by the next.
  const saved = await putSpaced({ pk: `USER#${sub}`, sk: "PROGRESS", data, updatedAt: new Date().toISOString() }, 1000);
  if (!saved) return json(429, { error: "Saving too fast; it will sync on the next change" });
  return json(200, { ok: true });
}

/** Account deletion (required by Apple App Store guideline 5.1.1(v)). Purchase records in the PURCHASES ledger are kept for accounting. */
export async function deleteMe(ev: Event) {
  const sub = userId(ev);
  const username = String(claims(ev)?.username ?? claims(ev)?.["cognito:username"] ?? sub);
  await markDeleted(sub); // first: from now on the old token can no longer recreate the profile
  await deletePartition(`USER#${sub}`);
  await del("USERS", sub);
  await del("FLAGS", sub);
  await cognito.send(new AdminDeleteUserCommand({ UserPoolId: process.env.USER_POOL_ID!, Username: username }));
  return json(200, { deleted: true });
}
