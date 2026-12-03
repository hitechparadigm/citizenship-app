#!/usr/bin/env node
// Checks issues against the writing standard (docs/writing-issues.md). Read-only; needs the GitHub CLI signed in with the repo scope.
//   node scripts/delivery-lint.mjs [--repo owner/repo] [--all] [--only 12,13] [--json] [--strict]
// Errors fail the run (exit 1). Warnings are advice. --strict makes warnings fail too. Closed issues are skipped unless --all.
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
const TYPES = ["type:epic", "type:story", "type:task", "bug"];
const VERIFIERS = ["automated", "tester-agent", "reviewer-agent", "owner"];
const SECTIONS = {
  epic: ["Outcome", "Why it matters", "Success measures", "Scope", "Stories", "Definition of done", "Verification"],
  story: ["Story", "Outcome", "Acceptance criteria", "Verification", "Out of scope"],
  task: ["Purpose", "Done when", "Verification"],
  bug: ["Persona", "Build", "Steps to reproduce", "Expected", "Actual", "Acceptance criteria", "Verification"],
  finding: ["Finding", "Evidence", "Guidance broken", "Suggested fix", "Verification"],
};
const VAGUE = /\b(user[- ]friendly|intuitive|properly|appropriately|works? well|fast|quickly|easily|robust|seamless|etc\.?)\b/i;
const TASK_VERBS = /^(implement|add|create|build|write|refactor|update|fix|set up|setup|make|improve|enable|support)\b/i;

/** Splits a body into { heading -> text } for headings of level 2 or 3 (issue forms use ###). */
function sections(body) {
  const out = {}; let current = null;
  for (const line of String(body ?? "").split(/\r?\n/)) {
    const h = line.match(/^#{2,3}\s+(.+?)\s*$/);
    if (h) { current = h[1]; out[current] = ""; continue; }
    if (current) out[current] += line + "\n";
  }
  return out;
}
const find = (secs, name) => { const key = Object.keys(secs).find((k) => k.toLowerCase().startsWith(name.toLowerCase())); return key === undefined ? undefined : secs[key].trim(); };
const checklist = (text) => String(text ?? "").split(/\r?\n/).filter((l) => /^\s*[-*]\s+\[[ xX]\]\s+\S/.test(l));
const blank = (t) => t === undefined || !t.replace(/[<>_*`\-\s]|n\/a/gi, "").length;

export function lintIssue(issue, { includeClosed = false } = {}) {
  if (!includeClosed && String(issue.state).toUpperCase() === "CLOSED") return [];
  const out = [];
  const err = (message) => out.push({ level: "error", message });
  const warn = (message) => out.push({ level: "warning", message });
  const labels = (issue.labels ?? []).map((l) => (typeof l === "string" ? l : l.name));
  const title = String(issue.title ?? "");

  const type = labels.includes("type:epic") ? "epic" : labels.includes("type:story") ? "story" : labels.includes("type:task") ? "task" : labels.includes("bug") ? "bug" : null;
  if (!type) { err(`no type label (one of ${TYPES.join(", ")})`); return out; }
  // A security finding (a bug the security reviewer filed) has its own shape: what, evidence, the guidance it breaks, the fix.
  const kind = type === "bug" && labels.includes("found-by:security-agent") ? "finding" : type;

  const agentLabels = labels.filter((l) => l.startsWith("agent:"));
  const assigned = (issue.assignees ?? []).map((x) => (typeof x === "string" ? x : x.login)).filter(Boolean);
  if (agentLabels.length && assigned.length) warn(`assigned to ${assigned.map((x) => "@" + x).join(", ")} and labelled ${agentLabels.join(", ")}: one holder at a time; a person holds it, so remove the agent label (or unassign and give it to the role)`);
  if (agentLabels.length > 1) warn(`${agentLabels.join(" and ")}: an item has one holder at a time; keep the label of the role whose turn it is (who verifies is the Verified by: line)`);
  if (/^\s*(epic|story|task|bug)\s*[:\-]/i.test(title)) err("title has a type prefix (the label says the type)");
  if (title.length > 100) err("title is longer than 100 characters");
  if ((type === "story" || type === "epic") && TASK_VERBS.test(title)) warn(`${type} title starts with a task verb; state the outcome ("Learner can ...")`);

  const secs = sections(issue.body);
  for (const name of SECTIONS[kind]) if (blank(find(secs, name))) err(`missing or empty section "${name}"`);

  if (type === "story") {
    const s = find(secs, "Story");
    if (!blank(s) && !/\bas (an?|the|our|my|one)\b[\s\S]*\bi want\b[\s\S]*\bso that\b/i.test(s)) err('"Story" must read: As a <persona>, I want <capability>, so that <benefit>');
  }
  if (type === "epic") {
    const m = checklist(find(secs, "Success measures"));
    if (m.length < 2) err("Success measures needs at least 2 checklist items");
    if (m.length > 8) err("Success measures has more than 8 items: split the epic");
  }
  if (kind === "finding") {
    const f = find(secs, "Finding");
    if (!blank(f) && !/\bseverity\s*:\s*(critical|high|medium|low|info)\b/i.test(f)) err('"Finding" must state the severity: Severity: critical, high, medium, low or info');
  }
  if (type === "story" || kind === "bug") {
    const ac = checklist(find(secs, "Acceptance criteria"));
    if (!blank(find(secs, "Acceptance criteria"))) {
      const min = kind === "bug" ? 1 : 2;
      if (ac.length < min) err(`Acceptance criteria needs at least ${min} checklist item${min > 1 ? "s" : ""}`);
      if (ac.length > 8) err("Acceptance criteria has at most 8 items: split the story");
      ac.forEach((line, n) => {
        const label = (line.match(/\*\*(AC\d+)\*\*/) ?? [])[1] ?? `criterion ${n + 1}`;
        const testable = /\bgiven\b[\s\S]*\bwhen\b[\s\S]*\bthen\b/i.test(line) || /\bwhen\b[\s\S]*\bshall\b/i.test(line) || /\b(shall|must not|must)\b/i.test(line);
        if (!testable) err(`${label} is not a testable statement (use Given/When/Then or WHEN ... THE SYSTEM SHALL ...)`);
        if (VAGUE.test(line)) warn(`${label} contains a vague word ("${line.match(VAGUE)[0]}"): say what is observed`);
      });
    }
  }
  if (type === "task") {
    const d = find(secs, "Done when");
    if (!blank(d) && checklist(d).length < 1) err('"Done when" needs at least 1 checklist item');
  }

  // Verification applies to every type.
  const v = find(secs, "Verification");
  if (!blank(v)) {
    const line = v.split(/\r?\n/).find((l) => /^\s*verified by\s*:/i.test(l));
    const named = line ? VERIFIERS.filter((x) => new RegExp(`\\b${x}\\b`, "i").test(line)) : [];
    if (!line || !named.length) err(`Verified by: must name at least one of ${VERIFIERS.join(", ")}`);
    const owner = named.includes("owner");
    if (owner && !/^\s*why owner\s*:\s*\S/im.test(v)) err("Verified by: owner needs a 'Why owner:' line (what an agent cannot check)");
    if (owner && !labels.includes("verify:owner")) err("Verified by: owner needs the verify:owner label");
    if (!owner && line && labels.includes("verify:owner")) err("verify:owner label is set but Verified by: does not name the owner");
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : d; };
  const repoFlags = opt("--repo", "") ? ["--repo", opt("--repo", "")] : [];
  const all = args.includes("--all"), json = args.includes("--json"), strict = args.includes("--strict");
  const only = opt("--only", "") ? new Set(opt("--only", "").split(",").map((x) => Number(x))) : null;
  let issues;
  try {
    issues = JSON.parse(execFileSync("gh", ["issue", "list", ...repoFlags, "--state", all ? "all" : "open", "--limit", "1000", "--json", "number,title,body,labels,state"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }));
  } catch { console.error("delivery-lint: could not read issues. Is the GitHub CLI installed and signed in (gh auth status)?"); process.exit(2); }
  const results = issues.filter((i) => !only || only.has(i.number)).map((i) => ({ number: i.number, title: i.title, problems: lintIssue(i, { includeClosed: all }) })).filter((r) => r.problems.length);
  const nErr = results.reduce((n, r) => n + r.problems.filter((p) => p.level === "error").length, 0);
  const nWarn = results.reduce((n, r) => n + r.problems.filter((p) => p.level === "warning").length, 0);
  if (json) console.log(JSON.stringify({ checked: issues.length, errors: nErr, warnings: nWarn, results }, null, 2));
  else {
    for (const r of results) { console.log(`#${r.number} ${r.title}`); for (const p of r.problems) console.log(`  ${p.level === "error" ? "ERROR  " : "warning"} ${p.message}`); }
    console.log(`\ndelivery-lint: ${issues.length} issues checked, ${nErr} error(s), ${nWarn} warning(s)`);
  }
  process.exit(nErr || (strict && nWarn) ? 1 : 0);
}
if (isMain) main();
