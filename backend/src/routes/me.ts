import { CognitoIdentityProviderClient, AdminDeleteUserCommand } from "@aws-sdk/client-cognito-identity-provider";
import { get, put, deletePartition, del } from "../lib/db";
import { isPremium } from "../lib/entitlements";
import { Event, HttpError, body, claims, json, userId } from "../lib/http";

const cognito = new CognitoIdentityProviderClient({});

export async function getMe(ev: Event) {
  const sub = userId(ev);
  const c = claims(ev)!;
  const profile = await get(`USER#${sub}`, "PROFILE");
  if (!profile) {
    const now = new Date().toISOString();
    await put({ pk: `USER#${sub}`, sk: "PROFILE", email: c.email, createdAt: now });
    await put({ pk: "USERS", sk: sub, email: c.email, createdAt: now });
  }
  return json(200, { sub, email: c.email, premium: await isPremium(sub), admin: String(c["cognito:groups"] ?? "").includes("admin") });
}

/** Progress is a single document per user, merged client-side (last-write-wins per field). Premium only. */
export async function getProgress(ev: Event) {
  const sub = userId(ev);
  if (!(await isPremium(sub))) throw new HttpError(402, "Premium required");
  const p = await get(`USER#${sub}`, "PROGRESS");
  return json(200, p?.data ?? null);
}

export async function putProgress(ev: Event) {
  const sub = userId(ev);
  if (!(await isPremium(sub))) throw new HttpError(402, "Premium required");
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
  await cognito.send(new AdminDeleteUserCommand({ UserPoolId: process.env.USER_POOL_ID!, Username: username }));
  return json(200, { deleted: true });
}
