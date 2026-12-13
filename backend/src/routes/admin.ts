import { randomUUID } from "node:crypto";
import { batchPut, clean, del, deletePartition, get, put, queryAll } from "../lib/db";
import { grantPremium, revokePremium } from "../lib/entitlements";
import { resetDevices } from "../lib/devices";
import { Event, HttpError, body, json, requireAdmin } from "../lib/http";

/** Who made a write that leaves no other trace (a delete, or an action that overwrites a single config item without
 *  keeping history). Recorded in DynamoDB only, never in CloudWatch — see T-08 in docs/threat-model.md. */
async function logAdmin(by: string, action: string, detail: Record<string, any> = {}) {
  const at = new Date().toISOString();
  await put({ pk: "ADMINLOG", sk: `${at}#${randomUUID()}`, by, action, at, ...detail });
}

// Content collections editable in the admin panel → DynamoDB partition key
const KINDS: Record<string, string> = {
  questions: "Q", lessons: "LESSON", chapters: "CHAPTER", glossary: "GLOSSARY", freetests: "FREETEST",
};

/** Ids come from the URL and the request body, so each is checked where it enters. A content id is a short text (glossary ids are
 *  the term itself, so spaces and accents are allowed) without slashes or control characters. A user id is a Cognito `sub`. */
const MAX_ITEMS = 5000;      // per collection in one import (the whole guide is under 1000 items)
const MAX_ITEM_BYTES = 300_000; // DynamoDB refuses items over 400 KB; fail with a clear 400 instead of a 500
const SUB = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function contentId(v: unknown): string {
  if (typeof v !== "string" || v.length < 1 || v.length > 120 || /[\u0000-\u001f\u007f/\\]/.test(v)) throw new HttpError(400, "Invalid id");
  return v;
}
function userSub(v: string): string {
  if (!SUB.test(v)) throw new HttpError(400, "Invalid user id");
  return v;
}
/** The sort key an item is stored under, from its id (glossary: the term). */
function itemKey(kind: string, item: any): string {
  return contentId(item.id ?? (kind === "glossary" ? (typeof item.term === "string" ? item.term : item.term?.en) : undefined));
}
function plainItem(item: unknown): any {
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new HttpError(400, "Each item must be an object");
  if (JSON.stringify(item).length > MAX_ITEM_BYTES) throw new HttpError(400, "Item too large");
  return item;
}

function kindPk(kind: string) {
  const pk = Object.hasOwn(KINDS, kind) ? KINDS[kind] : undefined;
  if (!pk) throw new HttpError(404, "Unknown collection");
  return pk;
}

function validate(kind: string, item: any) {
  const req = (cond: any, msg: string) => { if (!cond) throw new HttpError(400, msg); };
  if (kind === "questions") {
    req(item.prompt?.en, "prompt.en required");
    req(Array.isArray(item.options) && item.options.length >= 2 && item.options.every((o: any) => o?.en), "at least 2 options with .en");
    req(Number.isInteger(item.correct) && item.correct >= 0 && item.correct < item.options.length, "correct index out of range");
    req(item.chapter, "chapter required");
    item.status = item.status === "draft" ? "draft" : "published";
  }
  if (kind === "lessons") { req(item.title?.en && item.body?.en && item.chapter, "title.en, body.en, chapter required"); }
  if (kind === "chapters") { req(item.id && item.title?.en, "id and title.en required"); }
  if (kind === "glossary") {
    const en = (v: any) => (typeof v === "string" ? v : v?.en);
    req(en(item.term) && en(item.def), "term.en and def.en required"); item.id = item.id || en(item.term);
  }
  if (kind === "freetests") { req(Array.isArray(item.questionIds), "questionIds required"); }
}

export async function list(_ev: Event, kind: string) {
  const items = await queryAll(kindPk(kind));
  return json(200, items.map(clean));
}

export async function upsert(ev: Event, kind: string) {
  const by = requireAdmin(ev);
  const pk = kindPk(kind);
  // A single item can legitimately approach MAX_ITEM_BYTES (plainItem() checks that below): the default cap in
  // body() is for ordinary small requests, so this route needs its own, bigger one.
  const item = plainItem(body<any>(ev, MAX_ITEM_BYTES));
  validate(kind, item);
  item.id = item.id === undefined || item.id === null || item.id === "" ? (kind === "questions" ? `q${Date.now().toString(36)}` : randomUUID()) : contentId(item.id);
  item.updatedAt = new Date().toISOString();
  item.updatedBy = by;
  await put({ ...item, pk, sk: item.id });
  return json(200, item);
}

export async function remove(ev: Event, kind: string, id: string) {
  const by = requireAdmin(ev);
  const cid = contentId(id);
  await del(kindPk(kind), cid);
  await logAdmin(by, "remove", { kind, id: cid });
  return json(200, { deleted: id });
}

/** Bulk import: { questions: [...], lessons: [...], ... } — same shape as content/dist/seed.json.
 *  ?replace=1 first deletes every item of each collection present in the file (clean re-import). */
export async function importBundle(ev: Event) {
  const by = requireAdmin(ev);
  // A bulk import is the whole guide at once (same shape as content/dist/seed.json): the only real ceiling is API
  // Gateway's own ~10 MB payload limit, so cap just under that rather than the small default for ordinary requests.
  const b = body<any>(ev, 9_000_000);
  const replace = ev.queryStringParameters?.replace === "1";
  let n = 0, removed = 0;
  // Check everything first: a bad item must not leave a half-imported guide (or a replaced collection) behind.
  const plan = Object.entries(KINDS).map(([kind, pk]) => {
    const key = kind === "freetests" ? "freeTests" : kind;
    const items = b[key] ?? [];
    if (!Array.isArray(items)) throw new HttpError(400, `${key} must be a list`);
    if (items.length > MAX_ITEMS) throw new HttpError(400, `${key}: at most ${MAX_ITEMS} items per import`);
    items.forEach((it) => { plainItem(it); validate(kind, it); });
    return { kind, pk, items: items.map((it) => ({ ...it, pk, sk: itemKey(kind, it), updatedBy: by })) };
  });
  if (b.officials !== undefined && (!b.officials || typeof b.officials !== "object" || Array.isArray(b.officials))) throw new HttpError(400, "officials must be an object");
  for (const { pk, items } of plan) {
    if (replace && items.length) { removed += (await queryAll(pk)).length; await deletePartition(pk); }
    await batchPut(items);
    n += items.length;
  }
  // Who's who: import the seed only if there is none yet (or when replacing), so admin edits survive re-imports.
  if (b.officials && (replace || !(await get("CONFIG", "officials")))) {
    await put({ pk: "CONFIG", sk: "officials", ...b.officials });
    await logAdmin(by, "importOfficials", {});
  }
  return json(200, { imported: n, removed });
}

/** Who's who (office-holders), edited in Admin → Who's who and published inside the content bundles. */
export async function getOfficials() {
  const item = await get<any>("CONFIG", "officials");
  return json(200, item ? clean(item) : { asOf: null, federal: [], provinces: {} });
}
export async function saveOfficials(ev: Event) {
  const by = requireAdmin(ev);
  const o = body<any>(ev);
  if (!Array.isArray(o.federal) || typeof o.provinces !== "object") throw new HttpError(400, "federal[] and provinces{} required");
  for (const f of o.federal) if (!f?.role?.en || !f?.name) throw new HttpError(400, "Each federal row needs role.en and name");
  const value = { asOf: o.asOf || new Date().toISOString().slice(0, 10), federal: o.federal, provinces: o.provinces };
  await put({ pk: "CONFIG", sk: "officials", ...value });
  await logAdmin(by, "saveOfficials", {});
  return json(200, value);
}

export async function users() {
  const [list, purchases] = await Promise.all([queryAll("USERS"), queryAll("PURCHASES", { desc: true, limit: 500 })]);
  const paid = new Set(purchases.map((p: any) => p.sub));
  return json(200, list.map((u: any) => ({ sub: u.sk, email: u.email, createdAt: u.createdAt, hasPurchase: paid.has(u.sk) })));
}

export async function userDetail(_ev: Event, sub: string) {
  const items = await queryAll(`USER#${userSub(sub)}`);
  return json(200, items.map((i: any) => ({ sk: i.sk, ...clean(i) })));
}

export async function purchases() {
  return json(200, (await queryAll("PURCHASES", { desc: true, limit: 500 })).map(clean));
}

export async function flags() {
  return json(200, (await queryAll("FLAGS")).map(clean));
}

/** Results per channel (the ?src= on the link people first opened), best first. "direct" = no channel. */
export async function channels() {
  const rows = (await queryAll<Record<string, any>>("STATS")).filter((r) => String(r.sk).startsWith("src#"))
    .map((r) => ({ src: String(r.sk).slice(4), signups: Number(r.signups ?? 0), trials: Number(r.trials ?? 0), purchases: Number(r.purchases ?? 0),
      revenue: Number(r.revenueCents ?? 0) / 100, codes: Number(r.codes ?? 0), updatedAt: r.updatedAt ?? null }))
    .sort((a, b) => b.revenue - a.revenue || b.purchases - a.purchases || b.signups - a.signups);
  return json(200, rows);
}

/** Clears a user's device list (they can then sign in again on up to 3 devices) and removes the flag. */
export async function clearDevices(_ev: Event, sub: string) {
  await resetDevices(userSub(sub));
  return json(200, { ok: true });
}

export async function setPremium(ev: Event, sub: string) {
  const by = requireAdmin(ev);
  userSub(sub);
  const { premium } = body<{ premium?: unknown }>(ev);
  // A string such as "false" is truthy: only a real boolean may grant or revoke.
  if (typeof premium !== "boolean") throw new HttpError(400, "premium must be true or false");
  // Only for a user who exists, so a typo cannot create an entitlement for nobody.
  if (!(await get("USERS", sub))) throw new HttpError(404, "No such user");
  if (premium) await grantPremium(sub, "admin", `admin-${Date.now()}`);
  else await revokePremium(sub, "admin");
  await logAdmin(by, "setPremium", { sub, premium: !!premium });
  return json(200, { sub, premium: !!premium, ent: await get(`USER#${sub}`, "ENT#premium") });
}

export async function stats() {
  const [q, l, u, p, st] = await Promise.all([queryAll("Q"), queryAll("LESSON"), queryAll("USERS"), queryAll("PURCHASES"), queryAll("STATS")]);
  const revenue: Record<string, number> = {};
  p.forEach((x: any) => { if (x.amount) revenue[x.currency || "?"] = (revenue[x.currency || "?"] || 0) + Number(x.amount); });
  // AI coach usage, last 30 days (rows STATS / COACH#<date>)
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const days = st.filter((x: any) => String(x.sk).startsWith("COACH#") && String(x.sk).slice(6) >= since);
  const sum = (k: string) => days.reduce((n: number, x: any) => n + Number(x[k] ?? 0), 0);
  return json(200, {
    questions: q.length, published: q.filter((x: any) => x.status === "published").length,
    lessons: l.length, users: u.length, purchases: p.length, revenue,
    coach30d: { questions: sum("questions"), free: sum("free"), premium: sum("premium"), inputTokens: sum("inputTokens"), outputTokens: sum("outputTokens") },
  });
}
