#!/usr/bin/env node
// Delivery metrics from GitHub issues and deploy runs (needs the GitHub CLI signed in with the repo scope).
//   node scripts/delivery-metrics.mjs [--repo owner/repo] [--weeks 4] [--workflow Deploy] [--json]
// Prints Markdown for a project status update, or JSON with --json. Read-only. Numbers only: write the narrative yourself.
// The calculations live in scripts/lib/stats.mjs, which the portal uses too.
// What it can and cannot say:
//   - Cycle time is created -> closed. Time spent in each board status needs the project's own Insights charts.
//   - Deploy lead time is commit time -> end of the deploy run (the commit must be in the local clone).
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { computeStats } from "./lib/stats.mjs";

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
const fmt = (v, unit = "") => (v === null || v === undefined ? "n/a" : `${Math.round(v * 10) / 10}${unit}`);

export function metricsMarkdown(s) {
  const row = (cells) => `| ${cells.join(" | ")} |`;
  const q = s.queue, p = s.openByPriority;
  const lines = [];
  lines.push(`## Delivery metrics, last ${s.weeks} weeks (${s.generated.slice(0, 10)})`, "");
  lines.push(`**Status:** ${s.rag.level.toUpperCase()}. ${s.rag.reasons.map((r) => r.text).join(" ")}`);
  lines.push(`**Backlog now:** ${s.totals.open} open, ${s.totals.closed} done, ${s.totals.dropped} dropped (epics excluded). Open by priority: P0 ${p.P0}, P1 ${p.P1}, P2 ${p.P2}. Open bugs: ${s.totals.openBugs}.`);
  lines.push(`**Queues:** builder ${q.builder}, testers ${q.tester}, reviewer ${q.reviewer}, assigned to the owner ${q.ownerAssigned} (owner-action ${q.ownerAction}, needs a decision ${q.needsDecision}), awaiting verification ${q.needsVerification}${q.oldestVerificationDays === null ? "" : ` (oldest ${fmt(q.oldestVerificationDays, " d")})`}.`);
  lines.push("", row(["Week of", "Opened", "Closed", "Bugs opened", "Bugs closed", "Deploys", "Failed deploys"]), row(["---", "---:", "---:", "---:", "---:", "---:", "---:"]));
  s.weekly.forEach((w, k) => lines.push(row([w.week, w.opened, w.closed, w.bugsOpened, w.bugsClosed, s.deploys.weekly[k].deploys, s.deploys.weekly[k].failed])));
  lines.push("");
  lines.push(`**Cycle time** (created to closed): median ${fmt(s.cycleTimeDays.median, " d")}, p85 ${fmt(s.cycleTimeDays.p85, " d")}, from ${s.cycleTimeDays.sample} closed items. **Bug fix time:** median ${fmt(s.bugFixTimeDays.median, " d")} (${s.bugFixTimeDays.sample} bugs). **Oldest open item:** ${fmt(s.oldestOpenDays, " d")}.`);
  lines.push(`**Deploys:** ${s.deploys.total} finished, failure rate ${s.deploys.failureRate === null ? "n/a" : `${Math.round(s.deploys.failureRate * 100)}%`}, lead time (commit to deployed) median ${fmt(s.deploys.leadTimeMinutes.median, " min")} (${s.deploys.leadTimeMinutes.sample} deploys), time to restore median ${fmt(s.deploys.timeToRestoreMinutes.median, " min")}.`);
  const f = s.forecast;
  lines.push(f.enoughHistory ? `**Forecast:** ${f.remaining} open items at ${f.throughputP25} to ${f.throughputP75} closed a week: about ${fmt(f.weeksLow)} to ${fmt(f.weeksHigh)} weeks (naive throughput forecast).` : `**Forecast:** not enough history (${f.weeksOfHistory} full weeks; three are needed).`);
  if (s.cycleTimeDays.sample < 5) lines.push("", "_Few items have closed yet, so cycle times are not meaningful. Read the trend after a few weeks._");
  return lines.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback; };
  const weeks = Math.max(1, Math.min(26, Number(opt("--weeks", "4")) || 4));
  const repoFlags = opt("--repo", "") ? ["--repo", opt("--repo", "")] : [];
  const gh = (a) => execFileSync("gh", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  let issues, runs;
  try { issues = JSON.parse(gh(["issue", "list", ...repoFlags, "--state", "all", "--limit", "1000", "--json", "number,title,state,stateReason,createdAt,closedAt,labels,assignees"])); }
  catch { console.error("delivery-metrics: could not read issues. Is the GitHub CLI installed and signed in (gh auth status)?"); process.exit(1); }
  try { runs = JSON.parse(gh(["run", "list", ...repoFlags, "--workflow", opt("--workflow", "Deploy"), "--limit", "200", "--json", "conclusion,status,headSha,createdAt,updatedAt"])); } catch { runs = []; }
  const commitTime = (sha) => { try { return Date.parse(execFileSync("git", ["show", "-s", "--format=%cI", sha], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()); } catch { return null; } };
  const stats = computeStats({ issues, runs, weeks, commitTime });
  console.log(args.includes("--json") ? JSON.stringify(stats, null, 2) : metricsMarkdown(stats));
}
if (isMain) main();
