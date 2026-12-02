#!/usr/bin/env node
// Delivery metrics from GitHub issues and deploy runs (needs the GitHub CLI signed in with the repo scope).
//   node scripts/delivery-metrics.mjs [--repo owner/repo] [--weeks 4] [--workflow Deploy] [--json]
// Prints Markdown for a project status update, or JSON with --json. Read-only. Numbers only: write the narrative yourself.
// What it can and cannot say:
//   - Cycle time is created -> closed. Time spent in each board status needs the project's own Insights charts.
//   - Deploy lead time is commit time -> end of the deploy run (the commit must be in the local clone).
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback; };
const asJson = args.includes("--json");
const weeks = Math.max(1, Math.min(26, Number(opt("--weeks", "4")) || 4));
const repoArg = opt("--repo", "");
const workflow = opt("--workflow", "Deploy");

const gh = (a) => execFileSync("gh", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
const repoFlags = repoArg ? ["--repo", repoArg] : [];
let issues, runs;
try {
  issues = JSON.parse(gh(["issue", "list", ...repoFlags, "--state", "all", "--limit", "1000", "--json", "number,state,createdAt,closedAt,labels,assignees"]));
} catch (e) {
  console.error("delivery-metrics: could not read issues. Is the GitHub CLI installed and signed in (gh auth status)?");
  process.exit(1);
}
try {
  runs = JSON.parse(gh(["run", "list", ...repoFlags, "--workflow", workflow, "--limit", "200", "--json", "conclusion,status,headSha,createdAt,updatedAt"]));
} catch { runs = []; }

const day = 86400000;
const now = Date.now();
const has = (i, l) => i.labels.some((x) => x.name === l);
const weekStart = (t) => { const d = new Date(t); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.getTime(); };
const thisWeek = weekStart(now);
const weekKeys = Array.from({ length: weeks }, (_, k) => thisWeek - (weeks - 1 - k) * 7 * day);
const label = (t) => new Date(t).toISOString().slice(0, 10);
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };
const fmt = (v, unit = "") => (v === null || v === undefined ? "n/a" : `${Math.round(v * 10) / 10}${unit}`);

const work = issues.filter((i) => !has(i, "type:epic"));
const open = work.filter((i) => i.state === "OPEN");
const closed = work.filter((i) => i.state === "CLOSED" && i.closedAt);
const bugs = work.filter((i) => has(i, "bug"));

const weekly = weekKeys.map((w) => ({
  week: label(w),
  opened: work.filter((i) => weekStart(Date.parse(i.createdAt)) === w).length,
  closed: closed.filter((i) => weekStart(Date.parse(i.closedAt)) === w).length,
  bugsOpened: bugs.filter((i) => weekStart(Date.parse(i.createdAt)) === w).length,
  bugsClosed: bugs.filter((i) => i.closedAt && weekStart(Date.parse(i.closedAt)) === w).length,
}));
const cycleDays = closed.map((i) => (Date.parse(i.closedAt) - Date.parse(i.createdAt)) / day);
const bugCycle = bugs.filter((i) => i.closedAt).map((i) => (Date.parse(i.closedAt) - Date.parse(i.createdAt)) / day);
const ages = open.map((i) => (now - Date.parse(i.createdAt)) / day);
const verifying = open.filter((i) => has(i, "needs-verification"));

const byPriority = Object.fromEntries(["P0", "P1", "P2"].map((p) => [p, open.filter((i) => has(i, `priority:${p}`)).length]));
const queue = {
  builder: open.filter((i) => has(i, "agent:builder")).length,
  tester: open.filter((i) => has(i, "agent:tester")).length,
  ownerAssigned: open.filter((i) => i.assignees.length > 0).length,
  ownerAction: open.filter((i) => has(i, "owner-action")).length,
  needsVerification: verifying.length,
  oldestVerificationDays: verifying.length ? Math.max(...verifying.map((i) => (now - Date.parse(i.createdAt)) / day)) : null,
};

// Deploys: only finished runs count.
const finished = runs.filter((r) => r.status === "completed" && r.conclusion && r.conclusion !== "cancelled" && r.conclusion !== "skipped");
const commitTime = (sha) => { try { return Date.parse(execFileSync("git", ["show", "-s", "--format=%cI", sha], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()); } catch { return null; } };
const deployWeekly = weekKeys.map((w) => {
  const inWeek = finished.filter((r) => weekStart(Date.parse(r.createdAt)) === w);
  return { week: label(w), deploys: inWeek.length, failed: inWeek.filter((r) => r.conclusion !== "success").length };
});
const recent = finished.filter((r) => Date.parse(r.createdAt) >= weekKeys[0]);
const lead = recent.filter((r) => r.conclusion === "success").map((r) => { const c = commitTime(r.headSha); return c ? (Date.parse(r.updatedAt) - c) / 60000 : null; }).filter((v) => v !== null && v >= 0);
const failRate = recent.length ? recent.filter((r) => r.conclusion !== "success").length / recent.length : null;

const out = {
  repo: repoArg || "(current repository)",
  generated: new Date(now).toISOString(),
  weeks,
  totals: { open: open.length, closed: closed.length, epics: issues.filter((i) => has(i, "type:epic")).length, openBugs: bugs.filter((i) => i.state === "OPEN").length, bugsFoundByTesters: bugs.filter((i) => has(i, "found-by:tester-agent")).length },
  openByPriority: byPriority,
  queue,
  weekly,
  cycleTimeDays: { median: median(cycleDays), p90: pct(cycleDays, 90), sample: cycleDays.length },
  bugFixTimeDays: { median: median(bugCycle), sample: bugCycle.length },
  oldestOpenDays: ages.length ? Math.max(...ages) : null,
  deploys: { weekly: deployWeekly, total: recent.length, failureRate: failRate, leadTimeMinutes: { median: median(lead), p90: pct(lead, 90), sample: lead.length } },
};
if (asJson) { console.log(JSON.stringify(out, null, 2)); process.exit(0); }

const row = (cells) => `| ${cells.join(" | ")} |`;
const lines = [];
lines.push(`## Delivery metrics, last ${weeks} weeks (${label(now)})`);
lines.push("");
lines.push(`**Backlog now:** ${out.totals.open} open, ${out.totals.closed} closed (epics excluded). Open by priority: P0 ${byPriority.P0}, P1 ${byPriority.P1}, P2 ${byPriority.P2}. Open bugs: ${out.totals.openBugs}.`);
lines.push(`**Queues:** builder ${queue.builder}, testers ${queue.tester}, assigned to the owner ${queue.ownerAssigned} (of which owner-action ${queue.ownerAction}), awaiting verification ${queue.needsVerification}${queue.oldestVerificationDays === null ? "" : ` (oldest ${fmt(queue.oldestVerificationDays, " d")})`}.`);
lines.push("");
lines.push(row(["Week of", "Opened", "Closed", "Bugs opened", "Bugs closed", "Deploys", "Failed deploys"]));
lines.push(row(["---", "---:", "---:", "---:", "---:", "---:", "---:"]));
weekly.forEach((w, k) => lines.push(row([w.week, w.opened, w.closed, w.bugsOpened, w.bugsClosed, deployWeekly[k].deploys, deployWeekly[k].failed])));
lines.push("");
lines.push(`**Cycle time** (created to closed): median ${fmt(out.cycleTimeDays.median, " d")}, p90 ${fmt(out.cycleTimeDays.p90, " d")}, from ${out.cycleTimeDays.sample} closed items. **Bug fix time:** median ${fmt(out.bugFixTimeDays.median, " d")} (${out.bugFixTimeDays.sample} bugs). **Oldest open item:** ${fmt(out.oldestOpenDays, " d")}.`);
lines.push(`**Deploys:** ${out.deploys.total} finished, failure rate ${failRate === null ? "n/a" : `${Math.round(failRate * 100)}%`}, lead time (commit to deployed) median ${fmt(out.deploys.leadTimeMinutes.median, " min")}, p90 ${fmt(out.deploys.leadTimeMinutes.p90, " min")} (${out.deploys.leadTimeMinutes.sample} deploys).`);
if (out.cycleTimeDays.sample < 5) lines.push("");
if (out.cycleTimeDays.sample < 5) lines.push("_Few items have closed yet, so cycle times are not meaningful. Read the trend after a few weeks._");
console.log(lines.join("\n"));
