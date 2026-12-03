#!/usr/bin/env node
// Hands an item to a role or a person in one step: the holder changes and the comment with its Next: line is posted together, so an
// item is never left with a stale label or assignee (the runner skips those, correctly).
//
//   node scripts/delivery-handoff.mjs <issue> --to reviewer --action "verify AC1 to AC4" [--verify] [--note "what I did"]
//   node scripts/delivery-handoff.mjs <issue> --to @alice --action "decide whether to defer the legal pages" [--note ...]
//   node scripts/delivery-handoff.mjs <issue> --done [--note "verdict"]
//   add --dry-run to print the changes and write nothing; --repo owner/repo overrides .delivery/config.json
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
const WAITING = ["needs-human", "needs-verification"];

/**
 * Pure: the issue as it is, and where it goes. Returns { addLabels, removeLabels, addAssignees, removeAssignees, comment, close }.
 * `to`: a role name ("reviewer") or a person ("@alice"); or `done: true`. A role that does not exist is the caller's check.
 */
export function planHandoff(issue, { to, action, note = "", verify = false, done = false }) {
  const labels = (issue.labels ?? []).map((l) => (typeof l === "string" ? l : l.name));
  const assignees = (issue.assignees ?? []).map((a) => (typeof a === "string" ? a : a.login));
  if (!done && !to) throw new Error("say where it goes: --to <role|@person>, or --done");
  if (!done && !String(action ?? "").trim()) throw new Error("say what the next holder should do: --action \"...\"");
  if (to && !/^@?[A-Za-z0-9][A-Za-z0-9-]*$/.test(to)) throw new Error(`--to must be a role name or @login, not "${to}"`);
  const want = new Set(), people = [];
  if (done) { /* nobody holds a finished item */ }
  else if (to.startsWith("@")) { want.add("needs-human"); people.push(to.slice(1)); }
  else { want.add(`agent:${to}`); if (verify) want.add("needs-verification"); }
  const holderish = (l) => l.startsWith("agent:") || WAITING.includes(l);
  const next = done ? "Next: none — done" : `Next: ${to} — ${String(action).trim()}`;
  return {
    addLabels: [...want].filter((l) => !labels.includes(l)),
    removeLabels: labels.filter((l) => holderish(l) && !want.has(l)),
    addAssignees: people.filter((p) => !assignees.includes(p)),
    removeAssignees: assignees.filter((a) => !people.includes(a)),
    comment: `${String(note).trim() ? `${String(note).trim()}\n\n` : ""}${next}`,
    close: Boolean(done),
  };
}

export function main(argv = process.argv.slice(2), gh = (args) => execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60_000 })) {
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith("--") ? argv[i + 1] : undefined; };
  const n = argv.find((a) => /^\d+$/.test(a));
  if (!n) { console.error("usage: delivery-handoff.mjs <issue> --to <role|@person> --action \"...\" [--verify] [--note \"...\"] | --done [--note \"...\"] [--dry-run]"); return 2; }
  let repo = opt("--repo");
  if (!repo) { try { repo = JSON.parse(readFileSync(join(process.cwd(), ".delivery", "config.json"), "utf8")).repo; } catch { /* below */ } }
  if (!repo) { console.error("delivery-handoff: set repo in .delivery/config.json or pass --repo owner/repo"); return 2; }
  let plan;
  try {
    const issue = JSON.parse(gh(["issue", "view", n, "--repo", repo, "--json", "labels,assignees,state"]));
    plan = planHandoff(issue, { to: opt("--to"), action: opt("--action"), note: opt("--note"), verify: argv.includes("--verify"), done: argv.includes("--done") });
  } catch (e) { console.error(`delivery-handoff: ${String(e.stderr || e.message).split("\n")[0]}`); return 2; }
  const summary = [...plan.addLabels.map((l) => `+${l}`), ...plan.removeLabels.map((l) => `-${l}`), ...plan.addAssignees.map((a) => `+@${a}`), ...plan.removeAssignees.map((a) => `-@${a}`), plan.close ? "close" : ""].filter(Boolean).join(" ");
  console.log(`#${n}: ${summary || "holder already right"}; comment ends "${plan.comment.split("\n").pop()}"`);
  if (argv.includes("--dry-run")) return 0;
  const edit = ["issue", "edit", n, "--repo", repo];
  if (plan.addLabels.length) edit.push("--add-label", plan.addLabels.join(","));
  if (plan.removeLabels.length) edit.push("--remove-label", plan.removeLabels.join(","));
  if (plan.addAssignees.length) edit.push("--add-assignee", plan.addAssignees.join(","));
  if (plan.removeAssignees.length) edit.push("--remove-assignee", plan.removeAssignees.join(","));
  try {
    if (edit.length > 5) gh(edit);
    gh(["issue", "comment", n, "--repo", repo, "--body", plan.comment]);
    if (plan.close) gh(["issue", "close", n, "--repo", repo, "--reason", "completed"]);
  } catch (e) { console.error(`delivery-handoff: ${String(e.stderr || e.message).split("\n")[0]}`); return 1; }
  return 0;
}
if (isMain) process.exitCode = main();
