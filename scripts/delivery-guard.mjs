#!/usr/bin/env node
// Enforces an agent's shell and file limits for tools that can only restrict a whole tool, not a command or a path.
// Used as a Claude Code PreToolUse hook:  node scripts/delivery-guard.mjs --agent <name>
// Reads the hook JSON from stdin, applies .delivery/core/agents/<name>/agent.json and .delivery/core/policy.json, and
//   exits 2 with a reason on stderr to block, prints a JSON "ask" decision to ask the person, or exits 0 for no objection.
// It fails closed: an unknown agent, an unreadable policy or broken input blocks.
// What it is: a guard against an agent drifting out of its role. What it is not: a sandbox. A shell can do things no pattern list foresees;
// run untrusted work in a container. Limits are described in docs/agents.md.
import { readFileSync, existsSync, realpathSync } from "node:fs";
import { join, resolve, relative, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");

/** Shell-style pattern to a regular expression. `*` is a wildcard; a trailing " *" also matches the bare command, " * " matches zero or more words. */
export function shellToRegex(pattern, { contains = false } = {}) {
  let p = pattern.replace(/ \* /g, "\u0001").replace(/ \*$/, "\u0002").replace(/^\* /, "\u0003").replace(/\*/g, "\u0004");
  p = esc(p).replace(/\u0001/g, "(?: .* | )").replace(/\u0002/g, "(?: .*)?").replace(/\u0003/g, "(?:.* )?").replace(/\u0004/g, ".*");
  if (contains) return new RegExp((/^[\w]/.test(pattern) ? "(?<![\\w-])" : "") + p);
  return new RegExp(`^${p}$`);
}
/** Path glob to a regular expression: `**` crosses folders, `*` stays inside one. */
export function globToRegex(glob) {
  const out = esc(glob).replace(/\\\*\\\*|\*\*/g, "\u0001").replace(/\*/g, "[^/]*").replace(/\u0001/g, ".*");
  return new RegExp(`^${out}$`);
}

/** Splits a shell line into the pieces that would run, so a limit applies to each: ; && || | & newlines, `...` and $(...). */
export function splitAll(command) {
  return String(command).split(/;|&&|\|\||\||&|\r?\n|`|\$\(|\)|\(/).map((s) => s.trim()).filter(Boolean);
}
/** Splits only on single pipes (a pipeline of commands). */
export function splitPipeline(command) {
  return String(command).split(/(?<!\|)\|(?!\|)/).map((s) => s.trim()).filter(Boolean);
}
const SAFE_REDIRECTS = /\s*(?:\d?|&)>>?\s*\/dev\/null|\s*\d>&\d/g;
const FORBIDDEN = /;|&|`|\$\(|<|>|\|\||\r|\n/;

export function decideShell(shell, neverRun, command) {
  if (command === undefined || command === null || !String(command).trim()) return { decision: "allow" };
  const cmd = String(command);
  for (const p of neverRun ?? []) if (shellToRegex(p, { contains: true }).test(cmd)) return { decision: "deny", reason: `matches a never-run pattern (${p}); the owner must run this` };
  const pieces = splitAll(cmd);
  for (const d of shell.deny ?? []) {
    const re = shellToRegex(d);
    if (pieces.some((s) => re.test(s))) return { decision: "deny", reason: `blocked by this agent's deny rule (${d})` };
  }
  if (shell.mode === "allowlist") {
    const flat = cmd.replace(SAFE_REDIRECTS, "");
    if (FORBIDDEN.test(flat)) return { decision: "deny", reason: "this agent may run single commands and pipes only: no chaining (; && ||), background (&), command substitution, or redirects to files" };
    const allow = (shell.allow ?? []).map((a) => shellToRegex(a));
    for (const stage of splitPipeline(flat)) if (!allow.some((re) => re.test(stage))) return { decision: "deny", reason: `"${stage.slice(0, 80)}" is not on this agent's allowed command list; ask the owner or the builder to run it` };
  }
  return { decision: "allow" };
}

export function decideWrite(write, projectRoot, filePath) {
  const root = resolve(projectRoot);
  const abs = resolve(root, String(filePath ?? ""));
  const rel = relative(root, abs);
  if (!filePath || rel === "" || rel.startsWith("..") || isAbsolute(rel)) return { decision: "deny", reason: `${filePath || "(no path)"} is outside the project` };
  const p = rel.split(sep).join("/");
  const hit = (list) => (list ?? []).find((g) => globToRegex(g).test(p));
  const denied = hit(write.deny);
  if (denied) return { decision: "deny", reason: `${p} is not allowed for this agent (deny ${denied})` };
  if (write.mode === "allowlist" && !hit(write.allow)) return { decision: "deny", reason: `${p} is not in this agent's allowed paths (${(write.allow ?? []).join(", ")})` };
  if (hit(write.ask)) return { decision: "ask", reason: `${p} changes how the agents or pipeline behave; please confirm` };
  return { decision: "allow" };
}

const WRITE_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);

function loadJson(path) { return JSON.parse(readFileSync(path, "utf8")); }

/** Applies the policy to one tool call. Pure apart from reading the policy files. */
export function decide({ projectDir, agent, toolName, toolInput }) {
  if (!/^[a-z][a-z0-9-]*$/.test(String(agent ?? ""))) return { decision: "deny", reason: `unknown agent name "${agent}"` };
  const agentFile = join(projectDir, ".delivery", "core", "agents", agent, "agent.json");
  if (!existsSync(agentFile)) return { decision: "deny", reason: `no policy for agent "${agent}" (${agentFile} is missing)` };
  const policy = loadJson(agentFile);
  const globalFile = join(projectDir, ".delivery", "core", "policy.json");
  const never = existsSync(globalFile) ? loadJson(globalFile).neverRun ?? [] : [];
  const cfgFile = join(projectDir, ".delivery", "config.json");
  const cfg = existsSync(cfgFile) ? loadJson(cfgFile) : {};
  const specsDir = cfg.specsDir ?? "specs";
  // assisted: what the role allows is still confirmed by a person, call by call
  // Kept in this file (not imported from lib/autonomy.mjs) so the guard has no dependency that could fail to load.
  const confirm = (r) => (r.decision === "allow" && cfg.autonomy === "assisted" ? { decision: "ask", reason: "assisted autonomy: a person confirms every change" } : r);
  const fill = (list) => (list ?? []).map((g) => g.replace(/\{specsDir\}/g, specsDir.replace(/\/+$/, "")));
  if (toolName === "Bash") return confirm(decideShell(policy.access?.shell ?? { mode: "allowlist", allow: [], deny: [] }, never, toolInput?.command));
  if (WRITE_TOOLS.has(toolName)) {
    const w = policy.access?.write ?? { mode: "allowlist", allow: [], deny: ["**"], ask: [] };
    return confirm(decideWrite({ ...w, allow: fill(w.allow), deny: fill(w.deny), ask: fill(w.ask) }, projectDir, toolInput?.file_path ?? toolInput?.notebook_path));
  }
  return { decision: "allow" };
}

function main() {
  const block = (msg) => { process.stderr.write(`delivery-guard: ${msg}\n`); process.exit(2); };
  try {
    const i = process.argv.indexOf("--agent");
    const agent = i > 0 ? process.argv[i + 1] : undefined;
    if (!agent) block("missing --agent <name>");
    const input = JSON.parse(readFileSync(0, "utf8"));
    const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
    const r = decide({ projectDir, agent, toolName: input.tool_name, toolInput: input.tool_input });
    if (r.decision === "deny") block(`${agent} may not do this: ${r.reason}`);
    if (r.decision === "ask") process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: r.reason } }) + "\n");
  } catch (e) {
    block(`could not check this call (${e.message}); blocked for safety`);
  }
}
if (isMain) main();
