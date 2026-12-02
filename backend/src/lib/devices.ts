// Premium works on up to DEVICE_LIMIT devices at a time. Each app install / browser sends a random
// id (x-device-id) and a label (x-device-name). Devices unused for STALE_DAYS drop off by themselves.
// Accounts that churn through many devices are flagged for the admin (FLAGS partition).
import { get, put, del } from "./db";
import { getEntitlement } from "./entitlements";
import { Event, claims } from "./http";

export const DEVICE_LIMIT = 3;
const STALE_DAYS = 30;
const DAY = 86_400_000;
const FLAG_NEW_DEVICES = 8;   // distinct devices registered in 30 days
const FLAG_REMOVALS = 6;      // devices removed by the user in 30 days

export interface Device { id: string; name: string; first: string; last: string }
interface Doc { pk: string; sk: string; list: Device[]; added: string[]; removals: string[] }

const recent = (xs: string[] = []) => xs.filter((x) => Date.now() - new Date(x).getTime() < 30 * DAY);

function deviceOf(ev: Event) {
  const id = String(ev.headers?.["x-device-id"] ?? "");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) return null;
  const name = String(ev.headers?.["x-device-name"] ?? "").replace(/[^\w .,()·+-]/g, "").slice(0, 60) || "Device";
  return { id, name };
}

async function load(sub: string): Promise<Doc> {
  const d = await get<Doc>(`USER#${sub}`, "DEVICES");
  const doc: Doc = d ?? { pk: `USER#${sub}`, sk: "DEVICES", list: [], added: [], removals: [] };
  doc.list = (doc.list ?? []).filter((x) => Date.now() - new Date(x.last).getTime() < STALE_DAYS * DAY);
  return doc;
}

async function flag(sub: string, ev: Event | null, reason: string) {
  await put({ pk: "FLAGS", sk: sub, email: ev ? claims(ev)?.email : undefined, reason, at: new Date().toISOString() });
}

/** Registers this device if there is room. Returns whether Premium may be used here. */
export async function checkDevice(ev: Event, sub: string): Promise<{ ok: boolean; doc: Doc; current: string | null }> {
  const dev = deviceOf(ev);
  const doc = await load(sub);
  // No device id (a script or a modified client, not our app, which always sends one): Premium isn't honoured, so the
  // 3-device limit can't be skipped by leaving the header out.
  if (!dev) return { ok: false, doc, current: null };
  const now = new Date().toISOString();
  const found = doc.list.find((x) => x.id === dev.id);
  if (found) {
    if (Date.now() - new Date(found.last).getTime() > 3_600_000 || found.name !== dev.name) {
      found.last = now; found.name = dev.name;
      await put(doc);
    }
    return { ok: true, doc, current: dev.id };
  }
  if (doc.list.length >= DEVICE_LIMIT) return { ok: false, doc, current: dev.id };
  doc.list.push({ id: dev.id, name: dev.name, first: now, last: now });
  doc.added = [...recent(doc.added), now].slice(-30);
  await put(doc);
  if (doc.added.length >= FLAG_NEW_DEVICES) await flag(sub, ev, `${doc.added.length} new devices in 30 days`);
  return { ok: true, doc, current: dev.id };
}

/** Premium status for this request: an active entitlement AND an allowed device. */
export async function premiumHere(ev: Event, sub: string) {
  const ent = await getEntitlement(sub);
  if (!ent.active) return { premium: false, entitled: false, expiresAt: ent.expiresAt, trial: ent.trial, deviceLimit: false, devices: [] as (Device & { current: boolean })[] };
  const d = await checkDevice(ev, sub);
  return {
    premium: d.ok, entitled: true, expiresAt: ent.expiresAt, trial: ent.trial, deviceLimit: !d.ok && !!deviceOf(ev),
    devices: d.doc.list.map((x) => ({ ...x, current: x.id === d.current })),
  };
}

export async function removeDevice(ev: Event, sub: string, id: string) {
  const doc = await load(sub);
  const before = doc.list.length;
  doc.list = doc.list.filter((x) => x.id !== id);
  if (doc.list.length === before) return;
  doc.removals = [...recent(doc.removals), new Date().toISOString()].slice(-30);
  await put(doc);
  if (doc.removals.length >= FLAG_REMOVALS) await flag(sub, ev, `${doc.removals.length} devices removed in 30 days`);
}

export async function resetDevices(sub: string) {
  await del(`USER#${sub}`, "DEVICES");
  await del("FLAGS", sub);
}
