// Autonomy levels: how much people decide. One setting, `autonomy` in .delivery/config.json, read by the rules (delivery-sync),
// the Claude Code guard, the portal's gates table and the runner (delivery-run). Pure: config in, decisions out.
//
// The levels follow the AWS Agentic AI Security Scoping Matrix (agency within the role's limits, autonomy over who decides):
//   assisted    Scope 2: a person approves every change an agent makes (each file write and command asks) and decides every gate.
//   gated       Scope 2-3 (the default): agents act within their role's limits; people decide the requirement, design, plan and
//               release gates (G1, G2, G3, G6); agents verify (G4, G5).
//   autonomous  Scope 3-4: agents decide G1 to G5 (an agent never approves its own work: the reviewer decides the gates the analyst,
//               architect or builder prepared); people keep the release (G6) unless they hand it over explicitly.
// In every level the role limits and the never-run list still apply, and an agent hands an item to a person when it is stuck,
// when a decision is outside its role, or when the rules say a person must act (needs-human).
export const LEVELS = ["assisted", "gated", "autonomous"];
export const DEFAULT_LEVEL = "gated";

export const GATES = [
  { id: "G1", name: "Requirements", prepares: "analyst" },
  { id: "G2", name: "Design", prepares: "architect" },
  { id: "G3", name: "Plan", prepares: "analyst" },
  { id: "G4", name: "Change review", prepares: "builder" },
  { id: "G5", name: "Verification", prepares: "builder" },
  { id: "G6", name: "Release", prepares: "builder" },
];
const BY_LEVEL = {
  assisted: { G1: "owner", G2: "owner", G3: "owner", G4: "owner", G5: "owner", G6: "owner" },
  gated: { G1: "owner", G2: "owner", G3: "owner", G4: "reviewer", G5: "verifier", G6: "owner" },
  autonomous: { G1: "reviewer", G2: "reviewer", G3: "reviewer", G4: "reviewer", G5: "verifier", G6: "owner" },
};
export const SCOPE = { assisted: "AWS scoping matrix Scope 2 (prescribed agency, human approves every action)", gated: "Scope 2-3 (agents act within limits, people decide the gates that set direction and release)", autonomous: "Scope 3-4 (agents decide and act within limits; people supervise, and keep the release unless handed over)" };

/** Validates and returns { level, gates: {G1: "owner"|"reviewer"|"verifier"}, problems: [] }. `gates` in the config overrides single gates. */
export function autonomyOf(config = {}) {
  const problems = [];
  let level = config.autonomy ?? DEFAULT_LEVEL;
  if (!LEVELS.includes(level)) { problems.push(`autonomy "${level}" is not one of ${LEVELS.join(", ")}; using ${DEFAULT_LEVEL}`); level = DEFAULT_LEVEL; }
  const gates = { ...BY_LEVEL[level] };
  for (const [g, who] of Object.entries(config.gates ?? {})) {
    if (!gates[g]) { problems.push(`gates.${g} is not a gate (G1 to G6)`); continue; }
    if (!["owner", "reviewer", "verifier"].includes(who)) { problems.push(`gates.${g} must be owner, reviewer or verifier`); continue; }
    if (level === "assisted" && who !== "owner") { problems.push(`gates.${g}: in assisted every gate is the owner's`); continue; }
    gates[g] = who;
  }
  return { level, gates, problems };
}
/** True when, at this level, an action the role already allows must still be confirmed by a person (every write and command). */
export const confirmEveryAction = (config) => autonomyOf(config).level === "assisted";
/** True when the runner may take work with no person in the session. */
export const canRunUnattended = (config) => autonomyOf(config).level !== "assisted";

const WHO = { owner: "a person (the owner, or the team member listed for it)", reviewer: "the reviewer agent (never the role that prepared it)", verifier: "the verifier named in the item's `Verified by:`" };
/** The Markdown section the rules get, so every role knows the level in force. */
export function autonomyRules(config = {}) {
  const { level, gates } = autonomyOf(config);
  const rows = GATES.map((g) => `| ${g.id} | ${g.name} | ${g.prepares} | ${WHO[gates[g.id]]} |`).join("\n");
  const lines = [
    `## Autonomy: ${level}`,
    `This project runs at the **${level}** level (\`autonomy\` in \`.delivery/config.json\`; ${SCOPE[level]}). Levels: \`docs/autonomy.md\`.`,
    "",
    "| Gate | Decision | Prepared by | Decided by |",
    "|---|---|---|---|",
    rows,
    "",
    level === "assisted"
      ? "- Every file write and command you make is confirmed by a person first, even within your limits. Explain each one in a line before you make it."
      : "- Within your role's limits you act without asking. Your limits and the never-run list apply at every level.",
    "- At a gate a person decides: stop, add `needs-decision`, assign the person listed for it (or the owner), and end your comment with a `Next:` line naming them.",
    level === "autonomous"
      ? "- At a gate the reviewer decides: the reviewer reads the evidence the gate needs (see the lifecycle page), records the decision as a comment with `Gate G<n>: approved` or `Gate G<n>: changes needed`, and the work continues. The role that prepared the work never decides its gate."
      : null,
    "- Whatever the level, hand an item to a person (assign them, add `needs-human`, say why) when you are stuck after two attempts, when the decision is not yours, or when a person must act (accounts, credentials, money, legal, production).",
  ];
  return lines.filter((l) => l !== null).join("\n");
}

/**
 * The check an agent runs before it ends a turn (a Kiro Stop hook with an agent action), so it does not stop with work in scope left
 * undone, and does not loop. In assisted it only reports, because a person decides every next step. `"continueUntilDone": false` in
 * .delivery/config.json turns it off. `deployStatus` (optional) is the project's command that says whether a deploy is running or failed.
 */
export function continuePrompt(config = {}) {
  const { level } = autonomyOf(config);
  const deploy = config.deployStatus ? `\`${config.deployStatus}\`` : "the project's CI or deploy status (the latest workflow run for your commit)";
  const head = level === "assisted"
    ? "STOP CHECK (autonomy: assisted). Before handing back, list in two or three lines: what you finished, what is left, and the decision you need from the person. Do not start new work."
    : `CONTINUE CHECK (autonomy: ${level}) before handing back. Look at concrete signals only:
1. Scope: is any part of the latest request, or of the item you hold, not done? If yes, do it now.
2. Spec tasks: in the \`${config.specsDir ?? "specs"}/<feature>/tasks.md\` you worked on, is an unchecked item in scope with its prerequisites met? If yes, do it.
3. The ticket: does the item's body still match what you built (Keep the ticket true), and does your last comment end with a Next: line? If not, fix that first.
4. Push and deploy: if you pushed this session, check ${deploy}. Running: wait and check again, up to 25 minutes, doing other work in scope meanwhile. Failed: diagnose and fix; after two failed attempts, stop and report.
5. Unpushed commits: push them if your role and the rules allow it and the checks pass.
If you find work, start it now; do not summarize or ask first.`;
  return `${head}

STOPPING IS CORRECT when: all checks are clear; the next step is a person's (a gate the level gives to a person, accounts, credentials, money, legal, production); a product or design choice is ambiguous; the same fix failed twice; a tool you need is unavailable. Then say plainly what is done and what waits on whom, with a Next: line. Do not invent work, and run this check once per turn.`;
}
