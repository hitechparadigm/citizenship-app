// Delivery statistics as pure functions: issues and deploy runs in, numbers out. No I/O.
// Used by scripts/delivery-metrics.mjs (status updates) and scripts/delivery-portal.mjs (the portal), so both always agree.
// Every number here is computed by an explicit rule; nothing is estimated by a model.
//
// Issue shape: { number, title?, state: "OPEN"|"CLOSED", createdAt, closedAt?, labels: [{name}|string], assignees: [{login}|string] }
// Run shape:   { status, conclusion, headSha, createdAt, updatedAt }

export const DAY = 86_400_000;
const names = (list) => (list ?? []).map((x) => (typeof x === "string" ? x : x?.name ?? x?.login)).filter(Boolean);
export const labelsOf = (i) => names(i.labels);
export const has = (i, l) => labelsOf(i).includes(l);
export const isEpic = (i) => has(i, "type:epic");
/** Closed as not planned or as a duplicate: it left the scope, it was not delivered. */
export const isDropped = (i) => i.state === "CLOSED" && ["NOT_PLANNED", "DUPLICATE"].includes(String(i.stateReason ?? "").toUpperCase());
export const typeOf = (i) => (has(i, "type:epic") ? "epic" : has(i, "type:story") ? "story" : has(i, "type:task") ? "task" : has(i, "bug") ? "bug" : "other");
export const weekStart = (t) => { const d = new Date(t); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.getTime(); };
export const isoDay = (t) => new Date(t).toISOString().slice(0, 10);
export function median(a) { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
export function percentile(a, p) { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))]; }

/** Status of an item on the board. Uses the board's own value when the snapshot has it, otherwise derives one from state and labels. */
export function statusOf(i) {
  if (isDropped(i)) return "Dropped";
  if (i.state === "CLOSED") return "Done";
  if (i.boardStatus) return i.boardStatus;
  if (has(i, "needs-verification")) return "Testing";
  if (i.commits?.length) return "In Progress";
  return "Open";
}

/** Rules for the overall project status. Each rule that fires is listed as a reason; the worst one sets the colour. */
export function ragStatus({ openP0Bugs, lastDeploy, ownerBlockersP0, agingDays, dorCompliance }) {
  const reasons = [];
  if (lastDeploy && lastDeploy.conclusion !== "success") reasons.push({ level: "red", text: `The latest deploy (${isoDay(Date.parse(lastDeploy.createdAt))}) did not succeed.` });
  if (openP0Bugs > 0) reasons.push({ level: "red", text: `${openP0Bugs} open P0 bug${openP0Bugs > 1 ? "s" : ""}.` });
  if (ownerBlockersP0 > 0) reasons.push({ level: "amber", text: `${ownerBlockersP0} P0 item${ownerBlockersP0 > 1 ? "s" : ""} waiting on the owner.` });
  if (agingDays !== null && agingDays > 7) reasons.push({ level: "amber", text: `Work in progress or in testing for ${Math.round(agingDays)} days.` });
  if (dorCompliance !== null && dorCompliance < 0.8) reasons.push({ level: "amber", text: `Only ${Math.round(dorCompliance * 100)}% of open items meet the writing standard (Definition of Ready).` });
  const level = reasons.some((r) => r.level === "red") ? "red" : reasons.some((r) => r.level === "amber") ? "amber" : "green";
  if (!reasons.length) reasons.push({ level: "green", text: "No rule raised a concern." });
  return { level, reasons };
}

/**
 * @param {object} o
 * @param {object[]} o.issues
 * @param {object[]} [o.runs]
 * @param {number} [o.now]
 * @param {number} [o.weeks] number of weeks in the weekly tables
 * @param {(sha:string)=>number|null} [o.commitTime] commit time in ms, for deploy lead time
 * @param {(issue:object)=>boolean} [o.meetsStandard] whether an open item passes the writing standard (the linter)
 */
export function computeStats({ issues, runs = [], now = Date.now(), weeks = 4, commitTime = () => null, meetsStandard = null }) {
  weeks = Math.max(1, Math.min(52, weeks));
  const thisWeek = weekStart(now);
  const weekKeys = Array.from({ length: weeks }, (_, k) => thisWeek - (weeks - 1 - k) * 7 * DAY);
  const work = issues.filter((i) => !isEpic(i) && !isDropped(i));
  const open = work.filter((i) => i.state === "OPEN");
  const closed = work.filter((i) => i.state === "CLOSED" && i.closedAt);
  const bugs = work.filter((i) => has(i, "bug"));
  const age = (i) => (now - Date.parse(i.createdAt)) / DAY;

  const weekly = weekKeys.map((w) => ({
    week: isoDay(w),
    opened: work.filter((i) => weekStart(Date.parse(i.createdAt)) === w).length,
    closed: closed.filter((i) => weekStart(Date.parse(i.closedAt)) === w).length,
    bugsOpened: bugs.filter((i) => weekStart(Date.parse(i.createdAt)) === w).length,
    bugsClosed: bugs.filter((i) => i.closedAt && weekStart(Date.parse(i.closedAt)) === w).length,
  }));
  const cycleDays = closed.map((i) => (Date.parse(i.closedAt) - Date.parse(i.createdAt)) / DAY);
  const bugCycle = bugs.filter((i) => i.closedAt).map((i) => (Date.parse(i.closedAt) - Date.parse(i.createdAt)) / DAY);
  const verifying = open.filter((i) => has(i, "needs-verification"));
  const inFlight = open.filter((i) => ["In Progress", "Testing"].includes(statusOf(i)));

  const byPriority = Object.fromEntries(["P0", "P1", "P2"].map((p) => [p, open.filter((i) => has(i, `priority:${p}`)).length]));
  const byType = Object.fromEntries(["story", "task", "bug", "other"].map((t) => [t, { open: open.filter((i) => typeOf(i) === t).length, closed: closed.filter((i) => typeOf(i) === t).length }]));
  const byStatus = {};
  for (const i of work) { const s = statusOf(i); byStatus[s] = (byStatus[s] ?? 0) + 1; }
  const ownerItems = open.filter((i) => has(i, "owner-action") || has(i, "verify:owner") || has(i, "needs-decision") || names(i.assignees).length > 0);
  const queue = {
    builder: open.filter((i) => has(i, "agent:builder")).length,
    tester: open.filter((i) => has(i, "agent:tester")).length,
    reviewer: open.filter((i) => has(i, "agent:reviewer")).length,
    ownerAssigned: open.filter((i) => names(i.assignees).length > 0).length,
    ownerAction: open.filter((i) => has(i, "owner-action")).length,
    needsDecision: open.filter((i) => has(i, "needs-decision")).length,
    needsVerification: verifying.length,
    oldestVerificationDays: verifying.length ? Math.max(...verifying.map(age)) : null,
  };

  // Burn-up: scope (created) and done (closed) per day, from the first item to today.
  const firstDay = work.length ? Math.min(...work.map((i) => Date.parse(i.createdAt))) : now;
  const burnup = [];
  for (let t = Date.parse(isoDay(firstDay)); t <= now + DAY - 1; t += DAY) {
    const end = t + DAY;
    burnup.push({ day: isoDay(t), scope: work.filter((i) => Date.parse(i.createdAt) < end).length, done: closed.filter((i) => Date.parse(i.closedAt) < end).length });
  }

  // Forecast from weekly throughput. Only full weeks after the first item count. Fewer than three: no forecast.
  const fullWeeks = [];
  for (let w = weekStart(firstDay); w + 7 * DAY <= thisWeek; w += 7 * DAY) fullWeeks.push(closed.filter((i) => weekStart(Date.parse(i.closedAt)) === w).length);
  const recentWeeks = fullWeeks.slice(-8);
  let forecast = { remaining: open.length, weeksOfHistory: recentWeeks.length, enoughHistory: false };
  if (recentWeeks.length >= 3 && recentWeeks.some((n) => n > 0)) {
    const slow = Math.max(percentile(recentWeeks, 25), 0.5), fast = Math.max(percentile(recentWeeks, 75), 0.5);
    forecast = { ...forecast, enoughHistory: true, weeksLow: open.length / fast, weeksHigh: open.length / slow, throughputP25: percentile(recentWeeks, 25), throughputP75: percentile(recentWeeks, 75) };
  }

  // Deploys (DORA): frequency, change failure rate, lead time, time to restore.
  const finished = runs.filter((r) => r.status === "completed" && r.conclusion && r.conclusion !== "cancelled" && r.conclusion !== "skipped").sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const deployWeekly = weekKeys.map((w) => { const inWeek = finished.filter((r) => weekStart(Date.parse(r.createdAt)) === w); return { week: isoDay(w), deploys: inWeek.length, failed: inWeek.filter((r) => r.conclusion !== "success").length }; });
  const recent = finished.filter((r) => Date.parse(r.createdAt) >= weekKeys[0]);
  const lead = recent.filter((r) => r.conclusion === "success").map((r) => { const c = commitTime(r.headSha); return c ? (Date.parse(r.updatedAt) - c) / 60000 : null; }).filter((v) => v !== null && v >= 0);
  const restore = [];
  for (let k = 0; k < finished.length; k++) {
    if (finished[k].conclusion === "success" || (k > 0 && finished[k - 1].conclusion !== "success")) continue;
    const fix = finished.slice(k + 1).find((r) => r.conclusion === "success");
    if (fix) restore.push((Date.parse(fix.updatedAt) - Date.parse(finished[k].updatedAt)) / 60000);
  }
  const deploys = {
    weekly: deployWeekly,
    total: recent.length,
    perWeek: recent.length / weeks,
    failureRate: recent.length ? recent.filter((r) => r.conclusion !== "success").length / recent.length : null,
    leadTimeMinutes: { median: median(lead), p90: percentile(lead, 90), sample: lead.length },
    timeToRestoreMinutes: { median: median(restore), sample: restore.length },
    last: finished[finished.length - 1] ?? null,
  };

  const checkable = meetsStandard ? open : [];
  const dorCompliance = checkable.length ? checkable.filter(meetsStandard).length / checkable.length : null;
  const aging = [...inFlight].sort((a, b) => age(b) - age(a)).slice(0, 5).map((i) => ({ number: i.number, title: i.title, status: statusOf(i), ageDays: age(i) }));
  const rag = ragStatus({
    openP0Bugs: open.filter((i) => has(i, "bug") && has(i, "priority:P0")).length,
    lastDeploy: deploys.last,
    ownerBlockersP0: ownerItems.filter((i) => has(i, "priority:P0")).length,
    agingDays: aging.length ? aging[0].ageDays : null,
    dorCompliance,
  });

  return {
    generated: new Date(now).toISOString(),
    weeks,
    totals: { open: open.length, closed: closed.length, dropped: issues.filter((i) => !isEpic(i) && isDropped(i)).length, epics: issues.filter(isEpic).length, openBugs: bugs.filter((i) => i.state === "OPEN").length, bugsFoundByTesters: bugs.filter((i) => has(i, "found-by:tester-agent")).length },
    openByPriority: byPriority,
    byType,
    byStatus,
    queue,
    ownerItems: ownerItems.map((i) => ({ number: i.number, title: i.title, labels: labelsOf(i), ageDays: age(i) })).sort((a, b) => b.ageDays - a.ageDays),
    weekly,
    burnup,
    cycleTimeDays: { median: median(cycleDays), p85: percentile(cycleDays, 85), p90: percentile(cycleDays, 90), sample: cycleDays.length },
    bugFixTimeDays: { median: median(bugCycle), sample: bugCycle.length },
    oldestOpenDays: open.length ? Math.max(...open.map(age)) : null,
    aging,
    forecast,
    deploys,
    dorCompliance,
    rag,
  };
}
