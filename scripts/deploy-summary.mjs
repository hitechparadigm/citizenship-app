#!/usr/bin/env node
// Writes a Markdown summary of a deploy: what changed since the previous deploy, links, smoke test result.
// Used by the deploy workflows (appended to the run's summary page, and the release notes for prod).
// Usage: node scripts/deploy-summary.mjs --env dev|prod --previous <sha|unknown> [--smoke smoke.log] [--status success|failure]
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const env = opt("--env");
const status = opt("--status") ?? "success";
const git = (c) => { try { return execSync(`git ${c}`, { cwd: root, encoding: "utf8" }).trim(); } catch { return ""; } };
const cfg = JSON.parse(readFileSync(join(root, "infra", "cdk.json"), "utf8")).context.environments[env];
const head = git("rev-parse HEAD");
let previous = opt("--previous");
if (!previous || previous === "unknown" || !git(`cat-file -t ${previous}`)) previous = "";

const areas = [
  ["Study app", /^app\/(app|src)\//], ["App config", /^app\/(app|eas)\.json$/], ["API", /^backend\/src\//],
  ["Infrastructure", /^infra\/(lib|bin)\/|^infra\/cdk\.json$/], ["Content", /^content\/(source|dist)\//],
  ["Website", /^landing\/|^app\/public\//], ["Admin panel", /^admin\//], ["Pipeline and scripts", /^\.github\/|^\.githooks\/|^scripts\//],
  ["Tests", /\/test\//], ["Docs", /\.md$/],
];
const range = previous ? `${previous}..${head}` : `${head}~1..${head}`;
const files = git(`diff --name-only ${range}`).split("\n").filter(Boolean);
const touched = areas.filter(([, re]) => files.some((f) => re.test(f))).map(([n]) => n);
const commits = git(`log --no-merges --format=%h%x09%s ${range}`).split("\n").filter(Boolean);

const site = `https://${cfg.domain}`;
const short = (s) => s.slice(0, 7);
const icon = status === "success" ? "✅" : "❌";
const out = [];
out.push(`## ${icon} ${env === "prod" ? "Production" : "Dev"} deploy: \`${short(head)}\``);
out.push("");
out.push(previous
  ? `Changes since the previous ${env} deploy (\`${short(previous)}\`): ${commits.length} commit(s), ${files.length} file(s).`
  : "Previous deploy unknown: showing the latest commit only.");
out.push("");
if (touched.length) out.push(`**Areas:** ${touched.join(" · ")}`, "");
if (commits.length) {
  out.push("| Commit | Change |", "|---|---|");
  for (const c of commits.slice(0, 30)) { const [h, ...s] = c.split("\t"); out.push(`| \`${h}\` | ${s.join(" ").replace(/\|/g, "\\|")} |`); }
  if (commits.length > 30) out.push(`| … | ${commits.length - 30} more |`);
  out.push("");
}
if (files.some((f) => /^content\/dist\//.test(f))) {
  out.push(env === "dev" ? "**Content:** published to dev by this run." : "**Content:** changed. Publish it to prod: `node scripts/publish-content.mjs --env prod`.", "");
}
out.push("**Links**", "",
  `- Website and app: ${site}`, `- French: ${site}/fr/`, `- Admin: https://admin.${cfg.domain}`,
  `- API pricing: https://api.${cfg.domain}/pricing`, `- Deployed version: ${site}/version.json`, "");
const smoke = opt("--smoke");
if (smoke && existsSync(smoke)) {
  const lines = readFileSync(smoke, "utf8").split("\n").filter((l) => /^(ok|FAIL) /.test(l));
  const ok = lines.filter((l) => l.startsWith("ok")).length;
  out.push(`**Smoke test:** ${ok}/${lines.length} passed`, "");
  for (const l of lines) out.push(`- ${l.startsWith("ok") ? "✅" : "❌"} ${l.replace(/^(ok|FAIL)\s+/, "")}`);
  out.push("");
}
console.log(out.join("\n"));
