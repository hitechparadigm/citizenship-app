#!/usr/bin/env node
// Runs the security scanners that are installed, and reports what each found and which were missing. It writes its reports to a
// temporary folder (or --out DIR, outside the repository): every scanner except npm audit runs from that folder and is pointed at the
// project; npm audit runs in each package folder in read-only mode (no fix). Scanners may keep caches in your home folder.
//
//   node scripts/security-scan.mjs [--json] [--out DIR] [--only gitleaks,npm-audit] [--root DIR]
//
// Scanners (each optional; the deterministic evidence the security reviewer works from, per the AWS Well-Architected Agentic AI Lens
// advice to use deterministic checks as the authoritative signal):
//   ash         AWS Automated Security Helper: bundles secret, code, dependency and infrastructure-as-code scanners
//   gitleaks    secrets in the working tree and the git history
//   npm-audit   known vulnerabilities in npm dependencies, for every package-lock.json
//   checkov     infrastructure as code (CloudFormation, CDK output, Terraform, Kubernetes)
//   semgrep     code patterns (OWASP rules)
// Exit: 0 nothing at or above --fail-on (default high), 1 findings at or above it, 2 nothing could run.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync, realpathSync } from "node:fs";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
export const SEVERITIES = ["critical", "high", "medium", "low", "info"];
const rank = (s) => { const i = SEVERITIES.indexOf(String(s ?? "").toLowerCase()); return i < 0 ? SEVERITIES.length : i; };
const have = (cmd) => spawnSync(cmd, ["--version"], { encoding: "utf8", timeout: 30_000 }).status === 0 || spawnSync(cmd, ["version"], { encoding: "utf8", timeout: 30_000 }).status === 0;
const SKIP_DIRS = new Set(["node_modules", ".git", "cdk.out", "dist", "build", ".delivery"]);
function findFiles(root, name, depth = 4) {
  const out = [];
  const walk = (d, n) => { if (n > depth) return; for (const e of readdirSync(d)) { if (SKIP_DIRS.has(e)) continue; const p = join(d, e); let st; try { st = statSync(p); } catch { continue; } if (st.isDirectory()) walk(p, n + 1); else if (e === name) out.push(p); } };
  walk(root, 0);
  return out;
}

// ---- parsers: pure, tested with fixtures. Each returns [{ scanner, id, severity, title, where }].
export function parseGitleaks(json) {
  return (JSON.parse(json || "[]") ?? []).map((f) => ({ scanner: "gitleaks", id: f.RuleID, severity: "high", title: `Possible secret (${f.Description ?? f.RuleID})`, where: `${f.File}:${f.StartLine}${f.Commit ? ` (commit ${String(f.Commit).slice(0, 7)})` : ""}` }));
}
export function parseNpmAudit(json, lockPath) {
  const j = JSON.parse(json || "{}");
  return Object.entries(j.vulnerabilities ?? {}).map(([name, v]) => ({ scanner: "npm-audit", id: name, severity: v.severity, title: `${name}: ${(v.via ?? []).map((x) => (typeof x === "string" ? x : x.title)).filter(Boolean)[0] ?? "vulnerable dependency"}`, where: `${lockPath}${v.fixAvailable ? (v.fixAvailable.isSemVerMajor ? " (fix needs a major upgrade)" : " (fix available)") : " (no fix yet)"}` }));
}
export function parseCheckov(json) {
  const list = [].concat(JSON.parse(json || "[]"));
  return list.flatMap((r) => (r?.results?.failed_checks ?? []).map((c) => ({ scanner: "checkov", id: c.check_id, severity: String(c.severity ?? "medium").toLowerCase(), title: c.check_name, where: `${c.file_path}:${c.file_line_range?.[0] ?? ""} (${c.resource})` })));
}
export function parseSemgrep(json) {
  const map = { ERROR: "high", WARNING: "medium", INFO: "low" };
  return (JSON.parse(json || "{}").results ?? []).map((r) => ({ scanner: "semgrep", id: r.check_id, severity: map[r.extra?.severity] ?? "medium", title: String(r.extra?.message ?? r.check_id).split("\n")[0].slice(0, 160), where: `${r.path}:${r.start?.line}` }));
}
/** ASH v3 writes one record per finding to reports/ash.flat.json: { id, rule_id, severity, file_path, line_start, scanner, title|description }. */
export function parseAsh(json) {
  const j = JSON.parse(json || "[]");
  const list = Array.isArray(j) ? j : j.findings ?? [];
  return list.filter((f) => !f.suppressed && !f.is_suppressed).map((f) => ({ scanner: `ash/${f.scanner ?? f.scanner_name ?? "?"}`, id: f.rule_id ?? f.id ?? "finding", severity: String(f.severity ?? "medium").toLowerCase(), title: String(f.description ?? f.title ?? f.message ?? f.rule_id ?? "").split("\n")[0].slice(0, 160), where: `${f.file_path ?? ""}${f.line_start ?? f.line ? `:${f.line_start ?? f.line}` : ""}` }));
}

/** Runs one scanner. Returns { scanner, ran, reason?, findings }. `run(cmd, args, opts)` is spawnSync-like; tests pass a fake. */
export function runScanner(name, { root, out, run = spawnSync, exists = have }) {
  // Every scanner runs from the temporary output folder and is pointed at the project, so a scanner that writes into its working
  // directory (reports, caches) writes there, never in the project. npm audit must run in the package folder; it runs read-only.
  const sh = (cmd, args) => run(cmd, args, { cwd: out, encoding: "utf8", timeout: 15 * 60_000, maxBuffer: 256 * 1024 * 1024 });
  const missing = (cmd) => ({ scanner: name, ran: false, reason: `${cmd} is not installed`, findings: [] });
  try {
    if (name === "gitleaks") {
      if (!exists("gitleaks")) return missing("gitleaks");
      const rep = join(out, "gitleaks.json");
      const r = sh("gitleaks", ["git", "--no-banner", "--redact", "--report-format", "json", "--report-path", rep, root]);
      if (r.status !== 0 && r.status !== 1) return { scanner: name, ran: false, reason: `gitleaks exited ${r.status}`, findings: [] };
      return { scanner: name, ran: true, findings: existsSync(rep) ? parseGitleaks(readFileSync(rep, "utf8")) : [] };
    }
    if (name === "npm-audit") {
      if (!exists("npm")) return missing("npm");
      const locks = findFiles(root, "package-lock.json");
      if (!locks.length) return { scanner: name, ran: false, reason: "no package-lock.json", findings: [] };
      const findings = locks.flatMap((l) => { const dir = join(l, ".."); const r = run("npm", ["audit", "--json", "--omit=dev", "--no-fund", "--ignore-scripts"], { cwd: dir, encoding: "utf8", timeout: 5 * 60_000, maxBuffer: 64 * 1024 * 1024 }); return parseNpmAudit(r.stdout || "{}", relative(root, l)); });
      return { scanner: name, ran: true, findings };
    }
    if (name === "checkov") {
      if (!exists("checkov")) return missing("checkov");
      const r = sh("checkov", ["-d", root, "-o", "json", "--quiet", "--compact"]);
      return { scanner: name, ran: true, findings: parseCheckov(r.stdout || "[]") };
    }
    if (name === "semgrep") {
      if (!exists("semgrep")) return missing("semgrep");
      const r = sh("semgrep", ["scan", "--config", "p/owasp-top-ten", "--json", "--quiet", "--metrics", "off", root]);
      return { scanner: name, ran: true, findings: parseSemgrep(r.stdout || "{}") };
    }
    if (name === "ash") {
      if (!exists("ash")) return missing("ash");
      // Output goes outside the project (ASH's default is .ash/ash_output inside it).
      const r = sh("ash", ["scan", "--mode", "local", "--source-dir", root, "--output-dir", join(out, "ash"), "--no-progress", "--quiet"]);
      const flat = join(out, "ash", "reports", "ash.flat.json");
      if (!existsSync(flat)) return { scanner: name, ran: false, reason: `ash produced no report (exit ${r.status})`, findings: [] };
      return { scanner: name, ran: true, findings: parseAsh(readFileSync(flat, "utf8")) };
    }
    return { scanner: name, ran: false, reason: "unknown scanner", findings: [] };
  } catch (e) {
    return { scanner: name, ran: false, reason: `failed: ${String(e.message).split("\n")[0]}`, findings: [] };
  }
}
export const SCANNERS = ["ash", "gitleaks", "npm-audit", "checkov", "semgrep"];

const SECRET_SCANNERS = /gitleaks|detect-secrets|trufflehog/;
const fileOf = (where) => String(where ?? "").replace(/:\d+.*$/, "").replace(/ \(.*$/, "");
/**
 * Pure: results in, a report out. Deterministic triage, so no model decides what blocks:
 *  - findings are grouped by scanner, rule and file (one dependency or one template rule is one row, with a count);
 *  - `tracked(file)` says whether git stores the file. A secret found only in files git ignores (build output such as cdk.out) cannot
 *    leak through the repository and does not block; infrastructure findings in synthesized templates still count, because for CDK
 *    the synthesized template is what gets deployed.
 */
export function summarize(results, failOn = "high", tracked = () => true) {
  const all = results.flatMap((r) => r.findings).map((f) => ({ ...f, file: fileOf(f.where), inRepo: tracked(fileOf(f.where)) }));
  const groups = new Map();
  for (const f of all) {
    const key = `${f.scanner}|${f.id}|${f.file}`;
    const g = groups.get(key) ?? { ...f, count: 0, lines: [] };
    g.count++; g.lines.push(f.where);
    if (rank(f.severity) < rank(g.severity)) g.severity = f.severity;
    groups.set(key, g);
  }
  const findings = [...groups.values()].map((g) => ({ ...g, blocks: rank(g.severity) <= rank(failOn) && !(SECRET_SCANNERS.test(g.scanner) && !g.inRepo) }))
    .sort((a, b) => Number(b.blocks) - Number(a.blocks) || rank(a.severity) - rank(b.severity) || b.count - a.count);
  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, all.filter((f) => String(f.severity).toLowerCase() === s).length]));
  return { ran: results.filter((r) => r.ran).map((r) => r.scanner), missing: results.filter((r) => !r.ran).map((r) => ({ scanner: r.scanner, reason: r.reason })), counts, total: all.length, findings, blocking: findings.filter((f) => f.blocks).length, failOn };
}
export function toMarkdown(rep) {
  const lines = [`## Security scan`, `Ran: ${rep.ran.join(", ") || "none"}. Not run: ${rep.missing.map((m) => `${m.scanner} (${m.reason})`).join(", ") || "none"}.`,
    `${rep.total} findings (${SEVERITIES.map((s) => `${rep.counts[s]} ${s}`).join(", ")}) in ${rep.findings.length} groups. Blocking (${rep.failOn} or above, secrets only in tracked files): ${rep.blocking}.`];
  if (rep.findings.length) lines.push("", "| Blocks | Severity | Scanner | Finding | File | Count |", "|---|---|---|---|---|---|", ...rep.findings.slice(0, 60).map((f) => `| ${f.blocks ? "yes" : ""} | ${f.severity} | ${f.scanner} | ${String(f.title).replace(/\|/g, "\\|")} | ${String(f.file).replace(/\|/g, "\\|")}${f.inRepo ? "" : " (not in git)"} | ${f.count} |`));
  if (rep.findings.length > 60) lines.push(`… and ${rep.findings.length - 60} more groups (use --json).`);
  return lines.join("\n");
}

export function main(argv = process.argv.slice(2)) {
  const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
  const root = opt("--root", process.cwd());
  const out = opt("--out", mkdtempSync(join(tmpdir(), "security-scan-")));
  const only = opt("--only", null)?.split(",") ?? SCANNERS;
  const failOn = opt("--fail-on", "high");
  if (!SEVERITIES.includes(failOn)) { console.error(`security-scan: --fail-on must be one of ${SEVERITIES.join(", ")}`); return 2; }
  const results = only.map((s) => runScanner(s, { root, out }));
  const files = (() => { try { return new Set(spawnSync("git", ["-C", root, "ls-files"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).stdout.split("\n").filter(Boolean)); } catch { return null; } })();
  const rep = summarize(results, failOn, (f) => !files || files.has(f));
  console.log(argv.includes("--json") ? JSON.stringify({ ...rep, output: out }, null, 1) : `${toMarkdown(rep)}\n\nScanner output: ${out}`);
  if (!rep.ran.length) return 2;
  return rep.blocking ? 1 : 0;
}
if (isMain) process.exitCode = main();
