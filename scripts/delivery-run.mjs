#!/usr/bin/env node
// The runner: delivers board items with no person in the session. It picks the next item an agent holds, runs that role on it in
// Kiro or Claude Code (one item per session), checks the role left a comment with a Next: line, and moves on.
//
//   node scripts/delivery-run.mjs [--dry-run] [--max 3] [--only 12] [--tool kiro|claude] [--timeout 30] [--root DIR]
//
// It never takes an item a person holds (assigned, needs-human, needs-decision, owner-action), an epic, or an item with two agent
// labels. It refuses to run when the autonomy level is assisted (nobody could answer the agent's questions). It stops after two failed
// sessions in a row. Each session's output goes to .delivery/runs/ (git ignores it). Exit: 0 done, 1 a session failed, 2 cannot run.
// Docs: docs/runner.md. Safety: every session runs the role with its own limits and the never-run list; the runner adds no access.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { autonomyOf, canRunUnattended } from "./lib/autonomy.mjs";
import { holderOf, latestNext } from "./lib/team.mjs";

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
const PRIORITY = { "priority:P0": 0, "priority:P1": 1, "priority:P2": 2 };
const labelsOf = (i) => (i.labels ?? []).map((l) => (typeof l === "string" ? l : l.name));

/**
 * Pure: issues in, an ordered plan out. Each issue: { number, title, state, labels, assignees, comments: [{ body, author }], boardStatus,
 * createdAt }. `roles` is the list of roles the project defines. Returns { plan: [{ number, role, reason, next }], skipped: [{ number, why }] }.
 * Order: items waiting for verification, then items an agent holds, then Ready items nobody holds (by `defaultRole`); within each,
 * P0 first, then oldest.
 */
export function pickNext(issues, { roles, defaultRole = "builder" } = {}) {
  const plan = [], skipped = [];
  for (const i of issues) {
    if (i.state && i.state !== "OPEN") continue;
    const labels = labelsOf(i);
    if (labels.includes("type:epic")) continue;
    const h = holderOf(i);
    const next = latestNext(i.comments ?? []);
    if (h.kind === "person") { skipped.push({ number: i.number, why: h.who.length ? `held by ${h.who.map((x) => "@" + x).join(", ")}` : "waiting on a person" }); continue; }
    if (h.kind === "conflict") { skipped.push({ number: i.number, why: `two agent labels (${h.who.join(", ")}): fix the holder first` }); continue; }
    let role;
    if (h.kind === "agent") role = h.who;
    else if (i.boardStatus === "Ready") role = defaultRole;
    else continue; // backlog: nobody holds it and it is not Ready
    if (!roles.includes(role)) { skipped.push({ number: i.number, why: `role ${role} is not defined in .delivery/core/agents/` }); continue; }
    if (next && next.who.startsWith("@")) { skipped.push({ number: i.number, why: `the latest Next: line hands it to ${next.who}` }); continue; }
    if (next && next.who !== "none" && next.who !== role) { skipped.push({ number: i.number, why: `holder is ${role} but the latest Next: line names ${next.who}: fix the label` }); continue; }
    if (next && next.who === "none") { skipped.push({ number: i.number, why: "the latest Next: line says it is done; it is still open" }); continue; }
    const verifying = labels.includes("needs-verification");
    const tier = verifying ? 0 : h.kind === "agent" ? 1 : 2; // verification, then work an agent holds, then Ready work nobody holds
    plan.push({ number: i.number, title: i.title, role, next, reason: verifying ? "waiting for verification" : h.kind === "agent" ? `held by ${role}` : "Ready, nobody holds it", sort: [tier, Math.min(...labels.map((l) => PRIORITY[l] ?? 3), 3), Date.parse(i.createdAt ?? 0) || 0] });
  }
  plan.sort((a, b) => a.sort[0] - b.sort[0] || a.sort[1] - b.sort[1] || a.sort[2] - b.sort[2]);
  return { plan: plan.map(({ sort, ...p }) => p), skipped };
}

/** The instruction one session gets. It names the item and the expected end state, and nothing the role's rules do not already allow. */
export function sessionPrompt({ repo, item }) {
  return [
    `You are running unattended (no person in this session). Work on issue #${item.number} in ${repo} as your role, and only on that item.`,
    `Read the issue and all its comments first. ${item.next ? `The latest Next: line says: "${item.next.action}".` : "There is no Next: line yet."}`,
    "Follow your role's procedure and the project rules. When you stop, the issue must have a new comment from you that ends with a Next: line,",
    "and its holder (agent label or assignee) must match that line. If you need a decision or an action outside your role, hand it to a person as the rules say.",
    "Do not start other items.",
  ].join(" ");
}

/** The command for one session. `kiro`: kiro-cli V3 (runs the project's hooks); `claude`: Claude Code print mode with the role as the agent. */
export function sessionCommand(tool, role, prompt) {
  if (tool === "kiro") return ["kiro-cli", ["chat", "--no-interactive", "--agent-engine", "v3", "--trust-workspace", "--trust-all-tools", "--agent", role, prompt]];
  if (tool === "claude") return ["claude", ["-p", "--agent", role, "--permission-mode", "bypassPermissions", prompt]];
  throw new Error(`unknown tool ${tool} (kiro or claude)`);
}

/** A session succeeded when the item gained a comment with a Next: line, or was closed. */
export function sessionSucceeded(before, after) {
  if (!after) return false;
  if (after.state && after.state !== "OPEN") return true;
  const was = (before?.comments ?? []).length;
  return (after.comments ?? []).slice(was).some((c) => /^\s*Next:/im.test(String(c.body ?? "")));
}

// ---------------------------------------------------------------- tracker (gh)
const QUERY = (one) => `query($owner: String!, $name: String!${one ? ", $n: Int!" : ""}) { repository(owner: $owner, name: $name) {
  ${one ? "issue(number: $n) { ...F }" : "issues(first: 100, states: OPEN, orderBy: {field: CREATED_AT, direction: ASC}) { nodes { ...F } }"} } }
  fragment F on Issue { number title state createdAt labels(first: 30) { nodes { name } } assignees(first: 10) { nodes { login } }
    comments(last: 20) { nodes { body author { login } } } }`;
const BOARD = `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { issues(first: 100, states: OPEN) { nodes { number
  projectItems(first: 5) { nodes { project { number } fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } } } } } } } }`;
const norm = (n) => ({ number: n.number, title: n.title, state: n.state, createdAt: n.createdAt, labels: n.labels.nodes.map((l) => l.name), assignees: n.assignees.nodes.map((a) => a.login), comments: n.comments.nodes.map((c) => ({ body: c.body, author: c.author?.login ?? null })) });
function gql(query, vars) {
  const args = ["api", "graphql", "-f", `query=${query}`, ...Object.entries(vars).flatMap(([k, v]) => ["-F", `${k}=${v}`])];
  const r = JSON.parse(execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 60_000, stdio: ["ignore", "pipe", "pipe"] }));
  if (r.errors?.length) throw new Error(r.errors.map((e) => e.message).join("; "));
  return r.data;
}
function fetchIssues(repo, projectNumber) {
  const [owner, name] = repo.split("/");
  const issues = gql(QUERY(false), { owner, name }).repository.issues.nodes.map(norm);
  try {
    const board = gql(BOARD, { owner, name }).repository.issues.nodes;
    const status = new Map(board.map((b) => [b.number, b.projectItems.nodes.find((p) => projectNumber == null || p.project.number === Number(projectNumber))?.fieldValueByName?.name ?? null]));
    for (const i of issues) i.boardStatus = status.get(i.number) ?? null;
  } catch { /* board status needs read:project; without it only items an agent holds are picked */ }
  return issues;
}
const fetchIssue = (repo, n) => { const [owner, name] = repo.split("/"); return norm(gql(QUERY(true), { owner, name, n }).repository.issue); };

// ---------------------------------------------------------------- command line
/** Runs the planned sessions: at most `max`, stopping after two failures in a row. `runSession(item)` returns true when it succeeded. */
export function runPlan(plan, { max, runSession, log = console.log }) {
  let failedInARow = 0, failed = 0, ran = 0;
  for (const item of plan.slice(0, max)) {
    ran++;
    if (runSession(item)) { failedInARow = 0; continue; }
    failed++; failedInARow++;
    if (failedInARow >= 2) { log("delivery-run: two sessions in a row failed; stopping. Read the logs, then hand the items to a person if needed."); break; }
  }
  return { ran, failed };
}

const DEFAULT_DEPS = { fetchIssues, fetchIssue, spawn: spawnSync };
export function main(argv = process.argv.slice(2), deps = DEFAULT_DEPS) {
  const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
  const root = opt("--root", process.cwd());
  const dry = argv.includes("--dry-run");
  const config = (() => { try { return JSON.parse(readFileSync(join(root, ".delivery", "config.json"), "utf8")); } catch { return {}; } })();
  const { level } = autonomyOf(config);
  if (!canRunUnattended(config)) { console.error(`delivery-run: the autonomy level is ${level}; a person approves every action there, so nothing can run unattended (docs/autonomy.md).`); return 2; }
  if (!config.repo) { console.error("delivery-run: set repo in .delivery/config.json"); return 2; }
  const agentsDir = join(root, ".delivery", "core", "agents");
  const roles = existsSync(agentsDir) ? readdirSync(agentsDir).filter((r) => existsSync(join(agentsDir, r, "agent.json"))) : [];
  const tool = opt("--tool", config.runner?.tool ?? (existsSync(join(root, ".kiro")) ? "kiro" : "claude"));
  const max = Number(opt("--max", config.runner?.max ?? 3));
  const minutes = Number(opt("--timeout", config.runner?.timeoutMinutes ?? 30));
  const only = opt("--only", null);
  let issues;
  try { issues = deps.fetchIssues(config.repo, config.projectNumber); } catch (e) { console.error(`delivery-run: could not read the tracker (${String(e.message).split("\n")[0]})`); return 2; }
  if (only) issues = issues.filter((i) => String(i.number) === String(only));
  const { plan, skipped } = pickNext(issues, { roles, defaultRole: config.runner?.defaultRole ?? "builder" });
  console.log(`delivery-run: autonomy ${level}, tool ${tool}, ${plan.length} item(s) to work, up to ${max} this run`);
  for (const p of plan.slice(0, max)) console.log(`  #${p.number} → ${p.role} (${p.reason})${p.next ? `: ${p.next.action}` : ""}`);
  for (const s of skipped) console.log(`  skip #${s.number}: ${s.why}`);
  if (dry || !plan.length) return 0;
  const runs = join(root, ".delivery", "runs");
  mkdirSync(runs, { recursive: true });
  const runSession = (item) => {
    const before = deps.fetchIssue(config.repo, item.number);
    const [cmd, args] = sessionCommand(tool, item.role, sessionPrompt({ repo: config.repo, item }));
    const started = new Date().toISOString();
    console.log(`delivery-run: #${item.number} → ${item.role} …`);
    const r = deps.spawn(cmd, args, { cwd: root, encoding: "utf8", timeout: minutes * 60_000, maxBuffer: 64 * 1024 * 1024, env: process.env });
    const log = join(runs, `${started.replace(/[:.]/g, "-")}-${item.number}-${item.role}.log`);
    writeFileSync(log, `# ${started} #${item.number} ${item.role} (${tool})\n# exit ${r.status}${r.error ? ` (${r.error.message})` : ""}\n\n${r.stdout ?? ""}\n${r.stderr ?? ""}`);
    let after = null; try { after = deps.fetchIssue(config.repo, item.number); } catch { /* reported below */ }
    const ok = r.status === 0 && sessionSucceeded(before, after);
    console.log(`delivery-run: #${item.number} ${ok ? "done" : "FAILED"}: ${ok ? latestNext(after.comments)?.action ?? "closed" : "no comment with a Next: line"} (log ${log})`);
    return ok;
  };
  const { failed } = runPlan(plan, { max, runSession });
  return failed ? 1 : 0;
}
if (isMain) process.exitCode = main();
