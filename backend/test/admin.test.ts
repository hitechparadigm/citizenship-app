// Admin routes through the real router: who may call them, and what a crafted id or body can and cannot do.
// Uses an in-memory table (helpers/fake-db.ts). Run on the code before the fix, these tests fail.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { ADMIN, LEARNER, apiEvent, rows } from "./helpers/fake-db";
import { handler } from "../src/index";
import { s3 } from "../src/routes/content";

const call = async (ev: any) => { const r: any = await handler(ev); return { status: r.statusCode as number, body: r.body ? JSON.parse(r.body) : undefined }; };
const asAdmin = (method: string, path: string, body?: unknown, query?: Record<string, string>) => call(apiEvent({ method, path, sub: ADMIN, groups: "[admin]", body, query }));
const asLearner = (method: string, path: string, body?: unknown) => call(apiEvent({ method, path, sub: LEARNER, body }));
const quiet = (fn: () => Promise<void>) => async () => { const e = console.error; console.error = () => {}; try { await fn(); } finally { console.error = e; } };

beforeEach(() => { rows.clear(); });

test("a signed-in learner cannot use any admin route", async () => {
  for (const [m, p] of [["GET", "/admin/stats"], ["GET", "/admin/users"], ["PUT", "/admin/pricing"], ["POST", "/admin/import"], ["PUT", `/admin/users/${LEARNER}/premium`], ["DELETE", "/admin/c/questions/x"]] as const) {
    assert.equal((await asLearner(m, p, {})).status, 403, `${m} ${p}`);
  }
});

test("an admin group that only contains the word admin is not enough", async () => {
  const r = await call(apiEvent({ method: "GET", path: "/admin/stats", sub: LEARNER, groups: "[superadmin administrators]" }));
  assert.equal(r.status, 403);
});

test("unknown collections are refused, including names that exist on Object.prototype", async () => {
  assert.equal((await asAdmin("GET", "/admin/c/nothing")).status, 404);
  assert.equal((await asAdmin("PUT", "/admin/c/constructor", { id: "x" })).status, 404);
  assert.equal((await asAdmin("GET", "/admin/c/toString")).status, 404);
});

test("upsert: an id must be a short text without slashes or control characters", async () => {
  const lesson = (id: unknown) => ({ id, title: { en: "T" }, body: { en: "B" }, chapter: "c1" });
  for (const bad of [{ $gt: "" }, ["a"], 12, "a/b", "a\\b", "a\u0000b", "x".repeat(121), ""]) {
    const r = await asAdmin("PUT", "/admin/c/lessons", lesson(bad));
    assert.equal(r.status === 400 || r.status === 200 && typeof r.body.id === "string" && r.body.id !== bad, true, `id ${JSON.stringify(bad)} → ${r.status}`);
    if (r.status === 200) assert.notEqual(r.body.id, bad, "a bad id must never be stored as given");
  }
  // none of the refused ids may have created a row
  assert.equal([...rows.keys()].filter((k) => k.startsWith("LESSON|")).every((k) => /^LESSON\|[0-9a-f-]{36}$/.test(k)), true);
  assert.equal((await asAdmin("PUT", "/admin/c/lessons", lesson("rights-1"))).status, 200);
  assert.ok(rows.has("LESSON|rights-1"));
});

test("upsert: the writing admin's sub is stored on the item, not just in logs (#78)", async () => {
  const r = await asAdmin("PUT", "/admin/c/lessons", { title: { en: "T" }, body: { en: "B" }, chapter: "c1" });
  assert.equal(r.status, 200);
  assert.equal(rows.get(`LESSON|${r.body.id}`)?.updatedBy, ADMIN);
});

test("upsert: a glossary term with spaces and accents is a valid id", async () => {
  const r = await asAdmin("PUT", "/admin/c/glossary", { term: { en: "Fathers of Confederation", fr: "Pères de la Confédération" }, def: { en: "d" } });
  assert.equal(r.status, 200);
  assert.ok(rows.has("GLOSSARY|Fathers of Confederation"));
});

test("upsert: pk and sk in the body cannot redirect the write", async () => {
  const r = await asAdmin("PUT", "/admin/c/lessons", { id: "l1", pk: "USER#victim", sk: "ENT#premium", title: { en: "T" }, body: { en: "B" }, chapter: "c1" });
  assert.equal(r.status, 200);
  assert.equal(rows.has("USER#victim|ENT#premium"), false);
  assert.ok(rows.has("LESSON|l1"));
});

test("remove: a bad id is refused before anything is deleted", async () => {
  rows.set("LESSON|keep", { pk: "LESSON", sk: "keep" });
  assert.equal((await asAdmin("DELETE", `/admin/c/lessons/${encodeURIComponent("a/b")}`)).status, 400);
  assert.equal((await asAdmin("DELETE", "/admin/c/lessons/%00")).status, 400);
  assert.equal((await asAdmin("DELETE", `/admin/c/lessons/${"x".repeat(200)}`)).status, 400);
  assert.ok(rows.has("LESSON|keep"));
  assert.equal((await asAdmin("DELETE", "/admin/c/lessons/keep")).status, 200);
  assert.equal(rows.has("LESSON|keep"), false);
});

test("remove: who deleted the item is recorded in an ADMINLOG row, since nothing else survives the delete (#78)", async () => {
  rows.set("LESSON|gone", { pk: "LESSON", sk: "gone" });
  assert.equal((await asAdmin("DELETE", "/admin/c/lessons/gone")).status, 200);
  const log = [...rows.values()].find((r) => r.pk === "ADMINLOG" && r.action === "remove");
  assert.equal(log?.by, ADMIN);
  assert.equal(log?.kind, "lessons");
  assert.equal(log?.id, "gone");
});

test("import: a collection that is not a list, an item without an id, or an absurd size is a 400, never a 500 or a row named undefined", quiet(async () => {
  assert.equal((await asAdmin("POST", "/admin/import", { lessons: { not: "a list" } })).status, 400);
  assert.equal((await asAdmin("POST", "/admin/import", { lessons: [{ title: { en: "T" }, body: { en: "B" }, chapter: "c" }] })).status, 400);
  assert.equal((await asAdmin("POST", "/admin/import", { chapters: ["text"] })).status, 400);
  assert.equal((await asAdmin("POST", "/admin/import", { chapters: Array.from({ length: 5001 }, (_, n) => ({ id: `c${n}`, title: { en: "T" } })) })).status, 400);
  assert.equal([...rows.keys()].some((k) => k.endsWith("|undefined")), false);
  const ok = await asAdmin("POST", "/admin/import", { chapters: [{ id: "c1", title: { en: "One" } }], lessons: [{ id: "l1", title: { en: "T" }, body: { en: "B" }, chapter: "c1" }] });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.imported, 2);
}));

test("import: every imported item is stamped with the admin's sub (#78)", async () => {
  const ok = await asAdmin("POST", "/admin/import", { chapters: [{ id: "c1", title: { en: "One" } }] });
  assert.equal(ok.status, 200);
  assert.equal(rows.get("CHAPTER|c1")?.updatedBy, ADMIN);
});

test("import: a refused import writes nothing, even when the bad item comes after valid ones", quiet(async () => {
  for (const body of [
    { lessons: { not: "a list" } },
    { lessons: [{ title: { en: "T" }, body: { en: "B" }, chapter: "c" }] },
    { chapters: ["text"] },
    // valid chapters first, then a lesson without an id: the chapters must not be written either
    { chapters: [{ id: "c1", title: { en: "One" } }, { id: "c2", title: { en: "Two" } }], lessons: [{ id: "l1", title: { en: "T" }, body: { en: "B" }, chapter: "c1" }, { title: { en: "no id" } }] },
  ]) {
    rows.clear();
    assert.equal((await asAdmin("POST", "/admin/import", body)).status, 400, JSON.stringify(body).slice(0, 80));
    assert.deepEqual([...rows.keys()], [], `nothing written for ${JSON.stringify(body).slice(0, 80)}`);
  }
}));

test("import with replace: a bad item is refused before existing content is deleted", quiet(async () => {
  rows.set("CHAPTER|keep", { pk: "CHAPTER", sk: "keep", title: { en: "Existing" } });
  rows.set("LESSON|keep", { pk: "LESSON", sk: "keep", title: { en: "Existing" }, body: { en: "B" }, chapter: "keep" });
  // collections are processed in the order questions, lessons, chapters, glossary: the bad item is in the last one
  const r = await asAdmin("POST", "/admin/import", { lessons: [{ id: "l1", title: { en: "New" }, body: { en: "B" }, chapter: "c1" }], chapters: [{ id: "c1", title: { en: "New" } }], glossary: [{ def: { en: "no term" } }] }, { replace: "1" });
  assert.equal(r.status, 400);
  assert.deepEqual([...rows.keys()].sort(), ["CHAPTER|keep", "LESSON|keep"], "existing content survives and nothing new is written");
}));

test("user routes: the user id must look like a Cognito user id", async () => {
  for (const bad of ["../../PURCHASES", "x", "USER#abc", "11111111-1111-4111-8111-11111111111", "g1111111-1111-4111-8111-111111111111"]) {
    const id = encodeURIComponent(bad);
    assert.equal((await asAdmin("GET", `/admin/users/${id}`)).status, 400, `detail ${bad}`);
    assert.equal((await asAdmin("DELETE", `/admin/users/${id}/devices`)).status, 400, `devices ${bad}`);
    assert.equal((await asAdmin("PUT", `/admin/users/${id}/premium`, { premium: true })).status, 400, `premium ${bad}`);
  }
  assert.equal([...rows.keys()].some((k) => k.startsWith("ENT#") || k.includes("ENT#premium")), false);
});

test("set Premium: needs a boolean and an existing user (the string \"false\" used to grant Premium)", async () => {
  rows.set(`USERS|${LEARNER}`, { pk: "USERS", sk: LEARNER, email: "learner@example.com" });
  assert.equal((await asAdmin("PUT", `/admin/users/${LEARNER}/premium`, { premium: "false" })).status, 400);
  assert.equal((await asAdmin("PUT", `/admin/users/${LEARNER}/premium`, {})).status, 400);
  assert.equal(rows.has(`USER#${LEARNER}|ENT#premium`), false, "nothing granted by a bad request");
  const ghost = "33333333-3333-4333-8333-333333333333";
  assert.equal((await asAdmin("PUT", `/admin/users/${ghost}/premium`, { premium: true })).status, 404);
  assert.equal(rows.has(`USER#${ghost}|ENT#premium`), false, "no entitlement for a user that does not exist");
  assert.equal((await asAdmin("PUT", `/admin/users/${LEARNER}/premium`, { premium: true })).status, 200);
  assert.equal(rows.get(`USER#${LEARNER}|ENT#premium`)?.active, true);
  assert.equal((await asAdmin("PUT", `/admin/users/${LEARNER}/premium`, { premium: false })).status, 200);
  assert.equal(rows.get(`USER#${LEARNER}|ENT#premium`)?.active, false);
});

test("set Premium: who granted or revoked it is recorded in an ADMINLOG row (#78)", async () => {
  rows.set(`USERS|${LEARNER}`, { pk: "USERS", sk: LEARNER, email: "learner@example.com" });
  assert.equal((await asAdmin("PUT", `/admin/users/${LEARNER}/premium`, { premium: true })).status, 200);
  const grant = [...rows.values()].find((r) => r.pk === "ADMINLOG" && r.action === "setPremium");
  assert.equal(grant?.by, ADMIN);
  assert.equal(grant?.sub, LEARNER);
  assert.equal(grant?.premium, true);
  assert.equal((await asAdmin("PUT", `/admin/users/${LEARNER}/premium`, { premium: false })).status, 200);
  const revoke = [...rows.values()].filter((r) => r.pk === "ADMINLOG" && r.action === "setPremium").at(-1);
  assert.equal(revoke?.by, ADMIN);
  assert.equal(revoke?.premium, false);
});

test("officials: who last saved Who's who is recorded in an ADMINLOG row (#78)", async () => {
  const r = await asAdmin("PUT", "/admin/officials", { federal: [{ role: { en: "Prime Minister" }, name: "X" }], provinces: {} });
  assert.equal(r.status, 200);
  const log = [...rows.values()].find((r) => r.pk === "ADMINLOG" && r.action === "saveOfficials");
  assert.equal(log?.by, ADMIN);
});

test("pricing: pk and sk in the body cannot write to another record, and unknown fields are dropped", async () => {
  const body = { pk: "USER#victim", sk: "ENT#premium", currency: "CAD", basePrice: 14.99, coupons: [], evil: "<script>", sale: { active: false, percentOff: 10, injected: 1 } };
  const r = await asAdmin("PUT", "/admin/pricing", body);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(rows.has("USER#victim|ENT#premium"), false);
  const saved = rows.get("CONFIG|pricing")!;
  assert.ok(saved, "pricing is written to CONFIG/pricing");
  assert.equal(saved.pk, "CONFIG");
  assert.equal(saved.sk, "pricing");
  assert.equal("evil" in saved, false);
  assert.equal("injected" in saved.sale, false);
});

test("pricing: values that would break checkout or pages are refused", async () => {
  const put = (patch: Record<string, unknown>) => asAdmin("PUT", "/admin/pricing", { currency: "CAD", basePrice: 14.99, coupons: [], ...patch });
  assert.equal((await put({ currency: "cad$" })).status, 400);
  assert.equal((await put({ currency: undefined })).status, 400);
  assert.equal((await put({ basePrice: "free" })).status, 400);
  assert.equal((await put({ basePrice: NaN })).status, 400);
  assert.equal((await put({ coupons: [{ code: "AAA", percentOff: 10, active: true, maxUses: -1 }] })).status, 400);
  assert.equal((await put({ coupons: [{ code: "AAA", percentOff: 10, active: true, maxUses: 1.5 }] })).status, 400);
  assert.equal((await put({ coupons: [{ code: "AAA", percentOff: 10, active: true, expiresAt: "not a date" }] })).status, 400);
  assert.equal((await put({ coupons: [{ code: "AAA", percentOff: 10, active: true }, { code: "aaa", percentOff: 20, active: true }] })).status, 400);
  assert.equal((await put({ coupons: "nope" })).status, 400);
  assert.equal((await put({ description: { en: "x".repeat(5000) } })).status, 200, "long text is cut, not stored whole");
  assert.ok(String(rows.get("CONFIG|pricing")!.description.en).length <= 600);
});

test("publish: an admin's Cognito sub never reaches free.json or full.json, even though every source item carries it (#78)", async () => {
  rows.set("CHAPTER|c1", { pk: "CHAPTER", sk: "c1", id: "c1", order: 1, title: { en: "One" }, updatedBy: ADMIN });
  rows.set("LESSON|l1", { pk: "LESSON", sk: "l1", id: "l1", chapter: "c1", order: 1, title: { en: "T" }, body: { en: "B" }, free: true, status: "published", updatedBy: ADMIN });
  rows.set("Q|q1", { pk: "Q", sk: "q1", id: "q1", chapter: "c1", prompt: { en: "P" }, options: [{ en: "a" }, { en: "b" }], correct: 0, status: "published", updatedBy: ADMIN });
  rows.set("FREETEST|free-1", { pk: "FREETEST", sk: "free-1", id: "free-1", questionIds: ["q1"], updatedBy: ADMIN });
  rows.set("GLOSSARY|term1", { pk: "GLOSSARY", sk: "term1", id: "term1", term: { en: "Term" }, def: { en: "Def" }, updatedBy: ADMIN });
  rows.set("CONFIG|officials", { pk: "CONFIG", sk: "officials", asOf: "2024-01-01", federal: [], provinces: {}, updatedBy: ADMIN });

  const published = new Map<string, string>();
  const realSend = s3.send.bind(s3);
  (s3 as any).send = async (cmd: any) => {
    if (cmd.constructor.name === "PutObjectCommand") { published.set(cmd.input.Key, String(cmd.input.Body)); return {}; }
    throw new Error(`unexpected S3 command in test: ${cmd.constructor.name}`);
  };
  try {
    const r = await asAdmin("POST", "/admin/publish");
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.ok(published.has("free.json"), "free.json is written");
    assert.ok(published.has("full.json"), "full.json is written");
    for (const [key, raw] of published) {
      assert.equal(raw.includes("updatedBy"), false, `${key} must never contain updatedBy (an admin's Cognito sub)`);
    }
  } finally {
    (s3 as any).send = realSend;
  }
});

test("the real content bundle imports as it is (the deploy publishes it through this route)", async () => {
  const { readFileSync } = await import("node:fs");
  const seed = JSON.parse(readFileSync(new URL("../../content/dist/seed.json", import.meta.url), "utf8"));
  const r = await asAdmin("POST", "/admin/import", seed, { replace: "1" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const expected = seed.questions.length + seed.lessons.length + seed.chapters.length + seed.glossary.length + seed.freeTests.length;
  assert.equal(r.body.imported, expected);
  assert.equal([...rows.keys()].some((k) => k.endsWith("|undefined")), false);
  assert.equal([...rows.keys()].filter((k) => k.startsWith("LESSON|")).length, seed.lessons.length);
  assert.ok(rows.has("CONFIG|officials"), "Who's who is imported when there is none yet");
});
