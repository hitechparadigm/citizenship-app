// Premium works on up to DEVICE_LIMIT devices at a time. Each app install / browser sends a random
// id (x-device-id) and a label (x-device-name). Devices unused for STALE_DAYS drop off by themselves.
// Accounts that churn through many devices are flagged for the admin (FLAGS partition).
//
// Each device is its own item (USER#sub / DEVICE#<id>), and a separate counter (USER#sub / DEVICECOUNT) tracks how
// many slots are taken. Registering a new device claims a slot with one atomic conditional write (`reserve`, the
// same pattern lib/quota.ts uses for the coach's limits), then claims that device id with another atomic write
// (`putIfAbsent`, the same pattern `grantPremium` uses to claim a payment reference). Parallel first sign-ins used
// to read the device list, add one and write it all back, so several requests could each add a device before any
// of the writes landed and the list could grow past the limit (#28) — there is no such read-modify-write step here.
import { del, delIfExists, get, put, putIfAbsent, queryAll, release, reserve } from "./db";
import { getEntitlement } from "./entitlements";
import { Event, claims } from "./http";

export const DEVICE_LIMIT = 3;
const STALE_DAYS = 30;
const DAY = 86_400_000;
const FLAG_NEW_DEVICES = 8;   // distinct devices registered in 30 days
const FLAG_REMOVALS = 6;      // devices removed by the user in 30 days

export interface Device { id: string; name: string; first: string; last: string }
interface DeviceRow extends Device { pk: string; sk: string }
interface Meta { pk: string; sk: string; added: string[]; removals: string[] }

const recent = (xs: string[] = []) => xs.filter((x) => Date.now() - new Date(x).getTime() < 30 * DAY);
const deviceKey = (id: string) => `DEVICE#${id}`;
const countKey = (sub: string) => ({ pk: `USER#${sub}`, sk: "DEVICECOUNT" });
const claimSlot = (sub: string) => reserve(countKey(sub).pk, countKey(sub).sk, DEVICE_LIMIT);
const freeSlot = (sub: string) => release(countKey(sub).pk, countKey(sub).sk);

function deviceOf(ev: Event) {
  const id = String(ev.headers?.["x-device-id"] ?? "");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) return null;
  const name = String(ev.headers?.["x-device-name"] ?? "").replace(/[^\w .,()·+-]/g, "").slice(0, 60) || "Device";
  return { id, name };
}

const isStale = (x: DeviceRow) => Date.now() - new Date(x.last).getTime() >= STALE_DAYS * DAY;

/** All of this account's device rows, oldest filtering done for display only (storage is cleaned up by `reap`). */
async function devicesOf(sub: string): Promise<DeviceRow[]> {
  return (await queryAll<DeviceRow>(`USER#${sub}`)).filter((x) => x.sk.startsWith("DEVICE#"));
}

/** Frees the slots of devices that have been unused for STALE_DAYS, so a new sign-in can take their place. Only
 *  called when a new device finds no room — not on every request — since it is the one path where it matters. */
async function reap(sub: string) {
  for (const x of await devicesOf(sub)) {
    if (isStale(x) && (await delIfExists(x.pk, x.sk))) await freeSlot(sub);
  }
}

async function flag(sub: string, ev: Event | null, reason: string) {
  await put({ pk: "FLAGS", sk: sub, email: ev ? claims(ev)?.email : undefined, reason, at: new Date().toISOString() });
}

async function noteAdded(sub: string, ev: Event) {
  const meta = (await get<Meta>(`USER#${sub}`, "DEVICEMETA")) ?? { pk: `USER#${sub}`, sk: "DEVICEMETA", added: [], removals: [] };
  meta.added = [...recent(meta.added), new Date().toISOString()].slice(-30);
  await put(meta);
  if (meta.added.length >= FLAG_NEW_DEVICES) await flag(sub, ev, `${meta.added.length} new devices in 30 days`);
}

async function noteRemoved(sub: string, ev: Event | null) {
  const meta = (await get<Meta>(`USER#${sub}`, "DEVICEMETA")) ?? { pk: `USER#${sub}`, sk: "DEVICEMETA", added: [], removals: [] };
  meta.removals = [...recent(meta.removals), new Date().toISOString()].slice(-30);
  await put(meta);
  if (meta.removals.length >= FLAG_REMOVALS) await flag(sub, ev, `${meta.removals.length} devices removed in 30 days`);
}

/** Registers this device if there is room. Returns whether Premium may be used here. */
export async function checkDevice(ev: Event, sub: string): Promise<{ ok: boolean; current: string | null }> {
  const dev = deviceOf(ev);
  // No device id (a script or a modified client, not our app, which always sends one): Premium isn't honoured, so the
  // device limit can't be skipped by leaving the header out.
  if (!dev) return { ok: false, current: null };
  const now = new Date().toISOString();
  // Claim this device id first, with one atomic write, before deciding anything else. That is the one fact that must
  // never be decided twice: whether this id is brand new or already known. Checking "is it already in the list" and
  // only then writing it (the #28 bug) let several requests for the very same new id all see "not found" and all
  // try to add it; claiming it first means only one of them ever can, however many arrive at once (AC3).
  const justClaimed = await putIfAbsent({ pk: `USER#${sub}`, sk: deviceKey(dev.id), id: dev.id, name: dev.name, first: now, last: now });
  if (!justClaimed) {
    // Someone (possibly this same request a moment ago, possibly a sibling request for the same id) already
    // claimed it: it already holds a slot, so just refresh the last-seen time if it has been a while.
    const existing = await get<DeviceRow>(`USER#${sub}`, deviceKey(dev.id));
    if (existing && (Date.now() - new Date(existing.last).getTime() > 3_600_000 || existing.name !== dev.name)) {
      await put({ ...existing, last: now, name: dev.name });
    }
    return { ok: true, current: dev.id };
  }
  // Brand new: now claim one of the DEVICE_LIMIT slots atomically. If every slot looks taken, try once to reclaim
  // any that have gone stale; if there is still no room, undo the claim above so this device never counted.
  if (!(await claimSlot(sub))) {
    await reap(sub);
    if (!(await claimSlot(sub))) {
      await delIfExists(`USER#${sub}`, deviceKey(dev.id));
      return { ok: false, current: dev.id };
    }
  }
  await noteAdded(sub, ev);
  return { ok: true, current: dev.id };
}

/** Premium status for this request: an active entitlement AND an allowed device. */
export async function premiumHere(ev: Event, sub: string) {
  const ent = await getEntitlement(sub);
  if (!ent.active) return { premium: false, entitled: false, expiresAt: ent.expiresAt, trial: ent.trial, deviceLimit: false, devices: [] as (Device & { current: boolean })[] };
  const d = await checkDevice(ev, sub);
  const list = (await devicesOf(sub)).filter((x) => !isStale(x));
  return {
    premium: d.ok, entitled: true, expiresAt: ent.expiresAt, trial: ent.trial, deviceLimit: !d.ok && !!deviceOf(ev),
    devices: list.map((x) => ({ id: x.id, name: x.name, first: x.first, last: x.last, current: x.id === d.current })),
  };
}

export async function removeDevice(ev: Event, sub: string, id: string) {
  const removed = await delIfExists(`USER#${sub}`, deviceKey(id));
  if (!removed) return;
  await freeSlot(sub);
  await noteRemoved(sub, ev);
}

export async function resetDevices(sub: string) {
  const items = await queryAll<{ pk: string; sk: string }>(`USER#${sub}`);
  await Promise.all(items.filter((x) => x.sk.startsWith("DEVICE")).map((x) => del(x.pk, x.sk)));
  await del("FLAGS", sub);
}
