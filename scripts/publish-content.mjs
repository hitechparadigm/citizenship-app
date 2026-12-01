#!/usr/bin/env node
// Imports content/dist/seed.json into one environment and publishes free.json + full.json, the same code path as
// Admin → Import → Publish content. It invokes the API Lambda directly (lambda:InvokeFunction needs AWS admin rights in
// that account), so no Admin sign-in is needed. Repo content wins: lessons and questions in the file overwrite what
// is in the table. Who's who is only imported if the environment has none yet. Nothing is deleted.
// Usage: node scripts/publish-content.mjs --env dev|prod [--profile citizenship-<env>] [--dry-run]
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const env = opt("--env");
const environments = JSON.parse(readFileSync(join(root, "infra", "cdk.json"), "utf8")).context.environments;
if (!env || !environments[env]) { console.error(`Usage: node scripts/publish-content.mjs --env ${Object.keys(environments).join("|")}`); process.exit(1); }
const profile = opt("--profile") ?? (process.env.CI ? undefined : `citizenship-${env}`);
const aws = (...a) => execFileSync("aws", [...a, "--region", "ca-central-1", ...(profile ? ["--profile", profile] : []), "--output", "text"], { encoding: "utf8" }).trim();

const account = aws("sts", "get-caller-identity", "--query", "Account");
if (account !== environments[env].account) { console.error(`--env ${env} belongs in account ${environments[env].account}, not ${account}.`); process.exit(1); }
const fn = aws("cloudformation", "describe-stack-resources", "--stack-name", "CitizenshipApp", "--logical-resource-id", "ApiF70053CD", "--query", "StackResources[0].PhysicalResourceId");
const seed = readFileSync(join(root, "content", "dist", "seed.json"), "utf8");
const s = JSON.parse(seed);
console.log(`${env}: ${fn}\nseed ${s.version}: ${s.questions.length} questions, ${s.lessons.length} lessons (free: ${s.lessons.filter((l) => l.free).map((l) => l.id).join(", ")})`);
if (args.includes("--dry-run")) process.exit(0);

const dir = mkdtempSync(join(tmpdir(), "tnp-publish-"));
const call = (method, path, body) => {
  const ev = {
    version: "2.0", rawPath: path, rawQueryString: "", headers: { "content-type": "application/json" }, queryStringParameters: {},
    requestContext: { http: { method, path }, authorizer: { jwt: { claims: { sub: `ops-publish-content`, "cognito:groups": "[admin]" } } } },
    body: body ?? null, isBase64Encoded: false,
  };
  const inFile = join(dir, "event.json"), outFile = join(dir, "out.json");
  writeFileSync(inFile, JSON.stringify(ev));
  aws("lambda", "invoke", "--function-name", fn, "--cli-binary-format", "raw-in-base64-out", "--payload", `fileb://${inFile}`, outFile);
  const res = JSON.parse(readFileSync(outFile, "utf8"));
  if (res.statusCode !== 200) throw new Error(`${method} ${path} → ${res.statusCode}: ${res.body}`);
  return JSON.parse(res.body);
};
try {
  console.log("import:", JSON.stringify(call("POST", "/admin/import", seed)));
  console.log("publish:", JSON.stringify(call("POST", "/admin/publish")));
} finally { rmSync(dir, { recursive: true, force: true }); }
const web = JSON.parse(readFileSync(join(root, "infra", "cdk.json"), "utf8")).context.environments[env].domain;
console.log(`check: https://${web}/free.json`);
