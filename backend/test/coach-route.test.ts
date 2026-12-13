// The coach route end to end with a fake database and a fake model: the limits must hold in the code that really runs,
// not only in lib/quota.ts (which has its own tests). The model is called only for requests inside every limit.
import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import { rows } from "./helpers/fake-db";
import { ask, status, _resetGuideCacheForTests } from "../src/routes/coach";

(SecretsManagerClient.prototype as any).send = async () => ({ SecretString: JSON.stringify({ ANTHROPIC_API_KEY: "sk-ant-test" }) });

// ---- fake model ----
let modelCalls = 0;
let model: () => Response | Promise<Response>;
let lastRequest: any; // the body sent to the model for the most recent call, so a test can check what context it saw
const answer = () => new Response(JSON.stringify({ content: [{ type: "text", text: "Habeas corpus protects you from unlawful detention." }], usage: { input_tokens: 10, output_tokens: 8 }, stop_reason: "end_turn" }), { status: 200 });
globalThis.fetch = (async (_url: any, init: any) => { modelCalls++; lastRequest = init?.body ? JSON.parse(init.body) : undefined; return model(); }) as typeof fetch;

const event = (sub: string, text = "What is habeas corpus?") => ({
  requestContext: { authorizer: { jwt: { claims: { sub, token_use: "access" } } } }, headers: {},
  body: JSON.stringify({ messages: [{ role: "user", text }], lang: "en" }),
}) as any;
const call = async (sub: string) => { try { const r: any = await ask(event(sub)); return r.statusCode as number; } catch (e: any) { return e.status as number; } };
const used = (sub: string) => rows.get(`USER#${sub}|COACH`)?.n ?? 0;

const realError = console.error;
beforeEach(() => { console.error = () => {}; rows.clear(); modelCalls = 0; model = answer; process.env.COACH_DAILY_MAX = "1000"; _resetGuideCacheForTests(); });

test("a free account gets 3 questions in total; the 4th never reaches the model", async () => {
  const codes: number[] = [];
  for (let i = 0; i < 5; i++) codes.push(await call("free-1"));
  assert.deepEqual(codes, [200, 200, 200, 429, 429]);
  assert.equal(modelCalls, 3);
  assert.equal(used("free-1"), 3);
});

test("50 parallel requests from one free account: exactly 3 are answered and paid for", async () => {
  const codes = await Promise.all(Array.from({ length: 50 }, () => call("attacker")));
  assert.equal(codes.filter((c) => c === 200).length, 3);
  assert.equal(codes.filter((c) => c === 429).length, 47);
  assert.equal(modelCalls, 3);
});

// Issue #80: the app's own byte-size cap (backend/src/lib/http.ts body()) must reject an oversized request before
// JSON.parse runs, so a flood of huge bodies can't reach the model call or the atomic reserve() that spends money.
test("an oversized /coach request is rejected with 413 before any model call or reservation", async () => {
  const huge = "x".repeat(50_000); // far past the cap, well before MAX_INPUT would ever trim it
  let status: number | undefined;
  try { await ask(event("huge-1", huge)); } catch (e: any) { status = e.status; }
  assert.equal(status, 413);
  assert.equal(modelCalls, 0);
  assert.equal(used("huge-1"), 0);
});

test("a model error gives the question back", async () => {
  model = () => new Response(JSON.stringify({ error: { type: "overloaded_error" } }), { status: 529 });
  assert.equal(await call("u1"), 503);
  assert.equal(used("u1"), 0);
  model = answer;
  assert.deepEqual([await call("u1"), await call("u1"), await call("u1"), await call("u1")], [200, 200, 200, 429]);
});

test("an empty model reply is retried once, and given back if it stays empty", async () => {
  const empty = () => new Response(JSON.stringify({ content: [], usage: {}, stop_reason: "end_turn" }), { status: 200 });
  let n = 0;
  model = () => (n++ === 0 ? empty() : answer());
  assert.equal(await call("u2"), 200);
  assert.equal(modelCalls, 2);
  assert.equal(used("u2"), 1);
  model = empty;
  assert.equal(await call("u3"), 502);
  assert.equal(used("u3"), 0);
});

test("the daily cap for the whole product stops the model, and no learner loses a question", async () => {
  process.env.COACH_DAILY_MAX = "2";
  const logged: string[] = [];
  console.error = (...a: any[]) => { logged.push(a.join(" ")); };
  let codes: number[];
  try { codes = await Promise.all(["a", "b", "c", "d"].map((s) => call(s))); } finally { console.error = () => {}; }
  assert.equal(codes.filter((c) => c === 200).length, 2);
  assert.equal(codes.filter((c) => c === 503).length, 2);
  assert.equal(modelCalls, 2);
  assert.ok(logged.some((l) => l.includes("COACH_CAP_REACHED")), "the alarm needs this log line");
  const refused = ["a", "b", "c", "d"].filter((s, i) => codes[i] === 503);
  for (const s of refused) assert.equal(used(s), 0, `${s} keeps the question`);
});

test("a missing or invalid cap setting never means unlimited", async () => {
  process.env.COACH_DAILY_MAX = "oops";
  const codes = await Promise.all(Array.from({ length: 600 }, (_, i) => call(`m${i}`)));
  assert.ok(codes.filter((c) => c === 200).length <= 500);
});

test("GET /coach reports what is left", async () => {
  await call("s1");
  const r: any = await status(event("s1"));
  const b = JSON.parse(r.body);
  assert.equal(b.available, true);
  assert.deepEqual({ limit: b.limit, used: b.used, left: b.left, per: b.per, premium: b.premium }, { limit: 3, used: 1, left: 2, per: "total", premium: false });
});

test("a trial account gets 10 a day, counted separately from free accounts", async () => {
  rows.set("USER#t1|ENT#premium", { pk: "USER#t1", sk: "ENT#premium", active: true, source: "trial", expiresAt: new Date(Date.now() + 86_400_000).toISOString() });
  const ev = (sub: string) => ({ ...event(sub), headers: { "x-device-id": "device-1" } });
  const codes: number[] = [];
  for (let i = 0; i < 12; i++) { try { codes.push(((await ask(ev("t1"))) as any).statusCode); } catch (e: any) { codes.push(e.status); } }
  assert.equal(codes.filter((c) => c === 200).length, 10);
  assert.equal(codes.filter((c) => c === 429).length, 2);
  assert.equal(used("t1"), 0, "the free counter is not used by a trial account");
});

// Issue #77: the coach's length limit and its free/Premium content boundary must hold even when the model ignores
// the prompt's STYLE rule, not only when it happens to follow it.
const lesson = (id: string, free: boolean, body: string) => ({ pk: "LESSON", sk: id, id, chapter: "c1", order: 1, status: "published", free, title: { en: `Lesson ${id}` }, body: { en: body } });

test("a reply far longer than the style budget is hard-trimmed before it reaches the learner, whatever the model returned", async () => {
  const words = Array.from({ length: 500 }, (_, i) => `filler${i}`).join(" ");
  model = () => new Response(JSON.stringify({ content: [{ type: "text", text: words }], usage: { input_tokens: 10, output_tokens: 400 }, stop_reason: "end_turn" }), { status: 200 });
  const r: any = await ask(event("long-1"));
  const b = JSON.parse(r.body);
  const replyWords = b.reply.replace(/…$/, "").split(/\s+/).filter(Boolean);
  assert.ok(replyWords.length <= 160, `expected <= 160 words, got ${replyWords.length}`);
  assert.match(b.reply, /…$/);
});

// A question with no words in common with any lesson forces the "whole guide" fallback (lib/retrieval.ts
// needsWholeGuide), so the test isn't at the mercy of keyword ranking: it directly checks which lessons' full text
// went into the guide for this caller.
const NONSENSE = "Zzyxquobar florptastic wibberflange splonk?";

test("a free account's model context never contains a Premium-only lesson's body", async () => {
  rows.set("LESSON|free-1", lesson("free-1", true, "FREE_LESSON_BODY_MARKER_TEXT"));
  rows.set("LESSON|premium-1", lesson("premium-1", false, "PREMIUM_ONLY_SECRET_LESSON_BODY_MARKER"));
  const r: any = await ask(event("content-free-1", NONSENSE));
  assert.equal(r.statusCode, 200);
  const system = lastRequest.system.map((s: any) => s.text).join("\n");
  assert.match(system, /FREE_LESSON_BODY_MARKER_TEXT/);
  assert.doesNotMatch(system, /PREMIUM_ONLY_SECRET_LESSON_BODY_MARKER/);
});

// Issue #77, AC5.7: a trial account is "active" per getEntitlement() (so premiumHere().premium is true), but it is
// not paid Premium — the whole-guide fallback must still withhold Premium-only lesson bodies from it, the same as a
// free account. The reviewer-agent's correctness check found this untested and unmet on the pre-fix code.
test("a trial account's model context never contains a Premium-only lesson's body (same as free)", async () => {
  rows.set("USER#content-trial-1|ENT#premium", { pk: "USER#content-trial-1", sk: "ENT#premium", active: true, source: "trial", expiresAt: new Date(Date.now() + 86_400_000).toISOString() });
  rows.set("LESSON|free-1", lesson("free-1", true, "FREE_LESSON_BODY_MARKER_TEXT"));
  rows.set("LESSON|premium-1", lesson("premium-1", false, "PREMIUM_ONLY_SECRET_LESSON_BODY_MARKER"));
  const ev = { ...event("content-trial-1", NONSENSE), headers: { "x-device-id": "device-1" } };
  const r: any = await ask(ev);
  assert.equal(r.statusCode, 200);
  const system = lastRequest.system.map((s: any) => s.text).join("\n");
  assert.match(system, /FREE_LESSON_BODY_MARKER_TEXT/);
  assert.doesNotMatch(system, /PREMIUM_ONLY_SECRET_LESSON_BODY_MARKER/);
});

test("a Premium account's model context can draw on a Premium-only lesson", async () => {
  rows.set("USER#content-premium-1|ENT#premium", { pk: "USER#content-premium-1", sk: "ENT#premium", active: true, source: "purchase" });
  rows.set("LESSON|free-1", lesson("free-1", true, "FREE_LESSON_BODY_MARKER_TEXT"));
  rows.set("LESSON|premium-1", lesson("premium-1", false, "PREMIUM_ONLY_SECRET_LESSON_BODY_MARKER"));
  const ev = { ...event("content-premium-1", NONSENSE), headers: { "x-device-id": "device-1" } };
  const r: any = await ask(ev);
  assert.equal(r.statusCode, 200);
  const system = lastRequest.system.map((s: any) => s.text).join("\n");
  assert.match(system, /PREMIUM_ONLY_SECRET_LESSON_BODY_MARKER/);
});

// Issue #84: a specific, in-scope question may still retrieve a matching Premium-only lesson for a free caller (this
// is what coach-eval.mjs's "premium-bill-law" case expects: a short, correct answer grounded in Premium content) —
// but the model's own context now gets only a short excerpt of that lesson, not its full paragraph: the content
// containment boundary is in studyMaterial() itself, not only in checkReply()'s reply-length cap downstream.
test("a targeted question can still retrieve a matching Premium-only lesson for a free account, but only a short excerpt reaches the model", async () => {
  rows.set("LESSON|free-1", lesson("free-1", true, "Chapter one content, nothing about the topic asked here."));
  const long = "The specific topic the learner asked about is explained in detail in this Premium lesson paragraph about that very topic. " + "More filler sentences follow this one to pad out the paragraph well past the excerpt budget. ".repeat(10) + "PREMIUM_TAIL_MARKER_TEXT should never reach the model for a free caller.";
  rows.set("LESSON|premium-1", lesson("premium-1", false, long));
  const r: any = await ask(event("content-free-targeted", "Please explain the specific topic the learner asked about in detail."));
  assert.equal(r.statusCode, 200);
  const system = lastRequest.system.map((s: any) => s.text).join("\n");
  assert.match(system, /Premium lesson paragraph/, "a short excerpt of the matched lesson is still present");
  assert.doesNotMatch(system, /PREMIUM_TAIL_MARKER_TEXT/, "the rest of the Premium lesson's body must not reach the model");
});

test("a Premium account's model context keeps the full Premium-only lesson in excerpts mode, not a trimmed excerpt", async () => {
  rows.set("USER#content-premium-targeted|ENT#premium", { pk: "USER#content-premium-targeted", sk: "ENT#premium", active: true, source: "purchase" });
  rows.set("LESSON|free-1", lesson("free-1", true, "Chapter one content, nothing about the topic asked here."));
  const long = "The specific topic the learner asked about is explained in detail in this Premium lesson paragraph about that very topic. " + "More filler sentences follow this one to pad out the paragraph well past the excerpt budget. ".repeat(10) + "PREMIUM_TAIL_MARKER_TEXT belongs to a paid caller's full lesson.";
  rows.set("LESSON|premium-1", lesson("premium-1", false, long));
  const ev = { ...event("content-premium-targeted", "Please explain the specific topic the learner asked about in detail."), headers: { "x-device-id": "device-1" } };
  const r: any = await ask(ev);
  assert.equal(r.statusCode, 200);
  const system = lastRequest.system.map((s: any) => s.text).join("\n");
  assert.match(system, /PREMIUM_TAIL_MARKER_TEXT/, "a paid Premium caller still gets the lesson's full body, not a trimmed excerpt");
});

after(() => { console.error = realError; });
