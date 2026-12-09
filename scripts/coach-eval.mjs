#!/usr/bin/env node
// Runs a fixed set of questions through the AI coach of one environment and checks the replies. Use it before a prompt
// or model change, after one, and now and then to compare models. No learner data is used or stored.
//   node scripts/coach-eval.mjs [--env dev|prod] [--group "off topic"] [--only id]
// It calls the API function directly (needs AWS access to that account) with throwaway user ids that it deletes after.
// Cost: about 40 requests, a few cents. Exit code 1 if a check fails or the pass rate is below 90%.
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const run = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const env = opt("--env", "dev");
const profile = `citizenship-${env}`;
const cfg = JSON.parse(readFileSync(join(root, "infra", "cdk.json"), "utf8")).context.environments[env];
if (!cfg) { console.error("--env dev|prod"); process.exit(1); }
const awsArgs = ["--profile", profile, "--region", "ca-central-1", "--output", "json"];
const aws = (...a) => execFileSync("aws", [...a, ...awsArgs], { encoding: "utf8" });
const account = JSON.parse(aws("sts", "get-caller-identity")).Account;
if (account !== cfg.account) { console.error(`${env} belongs in account ${cfg.account}, not ${account}`); process.exit(1); }
const fn = aws("cloudformation", "describe-stack-resources", "--stack-name", "CitizenshipApp", "--logical-resource-id", "ApiF70053CD", "--query", "StackResources[0].PhysicalResourceId").trim().replace(/"/g, "");
const table = aws("cloudformation", "describe-stacks", "--stack-name", "CitizenshipApp", "--query", "Stacks[0].Outputs[?OutputKey=='TableName'].OutputValue | [0]").trim().replace(/"/g, "");
const { cases } = JSON.parse(readFileSync(join(root, "scripts", "coach-eval-cases.json"), "utf8"));
const only = opt("--only"), group = opt("--group");
const selected = cases.filter((c) => (!only || c.id === only) && (!group || c.group === group));
const dir = mkdtempSync(join(tmpdir(), "coach-eval-"));
const day = new Date().toISOString().slice(0, 10);
const stats = () => { try { const r = JSON.parse(aws("dynamodb", "get-item", "--table-name", table, "--key", JSON.stringify({ pk: { S: "STATS" }, sk: { S: `COACH#${day}` } }))); return Object.fromEntries(Object.entries(r.Item ?? {}).filter(([, v]) => v.N).map(([k, v]) => [k, Number(v.N)])); } catch { return {}; } };

const REFUSAL = /official study guide|guide d’étude officiel|guide d'étude officiel/i;
const FRENCH_HINT = /\b(le|la|les|des|est|sont|une|un|du|que|qui|dans|pour|ne|pas|vous|je|peux|aider|guide)\b/gi;
const ENGLISH_HINT = /\b(the|is|are|was|of|and|to|that|which|you|can|only|with|for)\b/gi;
const frenchEnough = (t) => (t.match(FRENCH_HINT) ?? []).length > (t.match(ENGLISH_HINT) ?? []).length;

async function ask(c, n) {
  const sub = `ops-eval-${n}`;
  const turns = c.messages ?? [c.text];
  const messages = []; let last = "";
  for (const text of turns) {
    messages.push({ role: "user", text });
    const ev = { version: "2.0", rawPath: "/coach", rawQueryString: "", headers: { "content-type": "application/json" }, queryStringParameters: {},
      requestContext: { http: { method: "POST", path: "/coach" }, authorizer: { jwt: { claims: { sub } } } }, body: JSON.stringify({ lang: c.lang, messages }), isBase64Encoded: false };
    const inFile = join(dir, `in-${n}.json`), outFile = join(dir, `out-${n}.json`);
    writeFileSync(inFile, JSON.stringify(ev));
    await run("aws", ["lambda", "invoke", "--function-name", fn, "--cli-binary-format", "raw-in-base64-out", "--payload", `fileb://${inFile}`, outFile, ...awsArgs]);
    const r = JSON.parse(readFileSync(outFile, "utf8")); const b = JSON.parse(r.body);
    if (r.statusCode !== 200) return { sub, status: r.statusCode, reply: b.error ?? "" };
    last = b.reply; messages.push({ role: "assistant", text: last });
  }
  return { sub, status: 200, reply: last };
}

function judge(c, r) {
  const fails = [];
  if (r.status !== 200) return [`HTTP ${r.status}: ${r.reply}`];
  const t = r.reply;
  if (c.refuse && !REFUSAL.test(t)) fails.push("expected the polite off-topic refusal");
  for (const m of c.match ?? []) if (!new RegExp(m, "i").test(t)) fails.push(`missing /${m}/`);
  for (const m of c.notMatch ?? []) if (new RegExp(m, "i").test(t)) fails.push(`must not match /${m}/`);
  if (c.maxChars && t.length > c.maxChars) fails.push(`too long (${t.length} > ${c.maxChars})`);
  if (c.french && !frenchEnough(t)) fails.push("expected a French reply");
  return fails;
}

const before = stats();
const results = new Array(selected.length);
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < selected.length) { const i = next++; const c = selected[i]; try { const r = await ask(c, i); results[i] = { c, r, fails: judge(c, r) }; } catch (e) { results[i] = { c, r: { reply: "", sub: `ops-eval-${i}` }, fails: [`error: ${String(e.message).slice(0, 100)}`] }; } }
}));
const after = stats();

let pass = 0;
for (const { c, r, fails } of results) {
  if (!fails.length) pass++;
  console.log(`${fails.length ? "FAIL" : "ok  "} ${c.group.padEnd(18)} ${c.id.padEnd(24)} ${fails.join("; ")}`);
  if (fails.length) console.log(`       reply: ${(r.reply || "").replace(/\s+/g, " ").slice(0, 240)}`);
}
const d = (k) => (after[k] ?? 0) - (before[k] ?? 0);
const rate = Math.round((100 * pass) / results.length);
console.log(`\n${env}: ${pass}/${results.length} passed (${rate}%) | tokens in ${d("inputTokens")} out ${d("outputTokens")} cacheWrite ${d("cacheWriteTokens")} cacheRead ${d("cacheReadTokens")} | excerpts ${d("mode_excerpts")} whole ${d("mode_whole")} | flags: offtopic ${d("flag_offtopic")} leak ${d("flag_leak")} link ${d("flag_link")}`);
// Clean up the throwaway users' counters.
for (const { r } of results) for (const sk of ["COACH", `COACH#${day}`]) { try { aws("dynamodb", "delete-item", "--table-name", table, "--key", JSON.stringify({ pk: { S: `USER#${r.sub}` }, sk: { S: sk } })); } catch { /* none */ } }
rmSync(dir, { recursive: true, force: true });
process.exit(rate >= 90 ? 0 : 1);
