// The coach route end to end with a fake database and a fake model: the limits must hold in the code that really runs,
// not only in lib/quota.ts (which has its own tests). The model is called only for requests inside every limit.
import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import { ddb } from "../src/lib/db";
import { ask, status } from "../src/routes/coach";

// ---- fake DynamoDB: Get/Put/Delete/Query/Update as the app uses them ----
const rows = new Map<string, Record<string, any>>();
const key = (k: any) => `${k.pk}|${k.sk}`;
const conditional = () => Object.assign(new Error("condition"), { name: "ConditionalCheckFailedException" });
(ddb as any).send = async (cmd: any) => {
  const i = cmd.input, kind = cmd.constructor.name;
  if (kind === "GetCommand") return { Item: rows.get(key(i.Key)) };
  if (kind === "PutCommand") { rows.set(key(i.Item), i.Item); return {}; }
  if (kind === "DeleteCommand") { rows.delete(key(i.Key)); return {}; }
  if (kind === "QueryCommand") return { Items: [...rows.values()].filter((r) => r.pk === i.ExpressionAttributeValues[":pk"]) };
  if (kind === "UpdateCommand") {
    const row = rows.get(key(i.Key)) ?? { ...i.Key };
    const v = i.ExpressionAttributeValues ?? {};
    if (i.UpdateExpression === "ADD n :one") { if ((row.n ?? 0) >= v[":limit"]) throw conditional(); row.n = (row.n ?? 0) + 1; }
    else if (i.UpdateExpression === "ADD n :neg") { if (!((row.n ?? 0) > 0)) throw conditional(); row.n -= 1; }
    else for (const [alias, field] of Object.entries<string>(i.ExpressionAttributeNames ?? {})) if (alias.startsWith("#a")) row[field] = (row[field] ?? 0) + v[`:a${alias.slice(2)}`];
    rows.set(key(i.Key), row);
    return { Attributes: row };
  }
  throw new Error(`unexpected ${kind}`);
};
(SecretsManagerClient.prototype as any).send = async () => ({ SecretString: JSON.stringify({ ANTHROPIC_API_KEY: "sk-ant-test" }) });

// ---- fake model ----
let modelCalls = 0;
let model: () => Response | Promise<Response>;
const answer = () => new Response(JSON.stringify({ content: [{ type: "text", text: "Habeas corpus protects you from unlawful detention." }], usage: { input_tokens: 10, output_tokens: 8 }, stop_reason: "end_turn" }), { status: 200 });
globalThis.fetch = (async () => { modelCalls++; return model(); }) as typeof fetch;

const event = (sub: string, text = "What is habeas corpus?") => ({
  requestContext: { authorizer: { jwt: { claims: { sub, token_use: "access" } } } }, headers: {},
  body: JSON.stringify({ messages: [{ role: "user", text }], lang: "en" }),
}) as any;
const call = async (sub: string) => { try { const r: any = await ask(event(sub)); return r.statusCode as number; } catch (e: any) { return e.status as number; } };
const used = (sub: string) => rows.get(`USER#${sub}|COACH`)?.n ?? 0;

const realError = console.error;
beforeEach(() => { console.error = () => {}; rows.clear(); modelCalls = 0; model = answer; process.env.COACH_DAILY_MAX = "1000"; });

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

after(() => { console.error = realError; });
