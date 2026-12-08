# Using the kit with your agentic tool
The kit's roles, rules, skills and policy are written once, tool-neutral, in `.delivery/core/`. `node scripts/delivery-sync.mjs --tool <name>` renders them into the files a tool reads. Switching tools, or using several, means running the sync again; nothing else changes. The board, labels, issue templates, personas, inputs register and scripts are the same for everyone.

## Support
| Tool | Status | What the sync writes | Where limits are enforced |
|---|---|---|---|
| **Kiro** (IDE and CLI) | **Tested in kiro-cli 3.8.0** (see below) | `.kiro/agents/*.json`, `.kiro/steering/delivery.md`, `.kiro/skills/` | By Kiro: each agent's `tools` list and `permissions.rules` |
| **Claude Code** | Format checked against Anthropic's documentation | `.claude/agents/*.md`, `.claude/skills/`, `CLAUDE.md`, `.claude/settings.json` and `.mcp.json` (only if absent) | By Claude Code: each agent's `tools` list (whole tools), plus `scripts/delivery-guard.mjs` as a PreToolUse hook (commands and paths), plus project `permissions.deny` |
| **Any other tool** (Codex, Cursor, Copilot, Gemini CLI, Aider, and so on) | **Generic route, not verified per tool** | `.delivery/AGENTS.delivery.md`, `.delivery/roles/`, `.delivery/skills/`, `.delivery/rules/delivery.md` | Nowhere: the agent is told its limits in words. Point your tool's project-instructions file at `.delivery/AGENTS.delivery.md` |

Many tools read an `AGENTS.md` at the repository root; check your tool's documentation. Add one line to your `AGENTS.md`: `For roles, board rules and sign-off, read .delivery/AGENTS.delivery.md.` Contributions of verified adapters for other tools are welcome (see the end of this page).

## Set up
```sh
sh path/to/agentic-delivery-kit/bootstrap/install.sh --tool claude      # or: kiro, all, generic, a comma list
node scripts/delivery-sync.mjs --tool claude,kiro                       # later: add or refresh tools
```
`--tool auto` (the default) picks the tools whose folder exists (`.kiro/`, `.claude/` or `CLAUDE.md`) and always writes the generic files. A file the sync generated carries a marker and is refreshed on the next run. A file you wrote or edited is never overwritten: the new version is written beside it as `<file>.kit-new` and the command exits 1 so you can merge.

### Claude Code
1. Run the installer with `--tool claude`. It writes `.claude/agents/`, `.claude/skills/`, `CLAUDE.md` (imports `AGENTS.md` when you have one, and the delivery rules), `.claude/settings.json` (denies the never-run commands) and `.mcp.json` (the GitHub MCP server). If you already have a `CLAUDE.md` or settings file, merge the `.kit-new` copies.
2. Give it a token. `.mcp.json` reads it from the environment and stores nothing: `export GITHUB_PAT="$(gh auth token)"` (after `gh auth refresh -s project`), then start `claude` from that shell. Claude Code asks you to approve a project-scoped MCP server the first time.
3. Run a role as the main session with `claude --agent builder`, or ask Claude to use the `tester` subagent. Check `/agents` lists all four.
4. Agent files load at session start; restart after a sync. Confirm the guard works: `node scripts/delivery-guard.mjs --agent tester` with a JSON tool call on stdin exits 2 for a blocked command (the tests in `tests/guard.test.mjs` show examples).

### Kiro
1. Run the installer with `--tool kiro`. It writes `.kiro/agents/`, `.kiro/steering/delivery.md` (always included) and `.kiro/skills/`.
2. Connect the GitHub MCP server in `~/.kiro/settings/mcp.json` (the adopting guide in the kit repository shows the file) and give it a token through an environment variable.
3. Choose the agent in the chat panel's agent picker (IDE) or with `kiro-cli --agent <name>`. Restart the session after a sync.

### Anything else
Run the installer with `--tool generic` (or `auto` in a project with no tool folders). Then make your tool load `.delivery/AGENTS.delivery.md` as project instructions, and tell the agent which role it has: "Take the tester role: read `.delivery/roles/tester.md` and follow it". Roles then rely on the agent following them. Use your tool's own permission settings to restrict shell and file access where it offers them, and mirror the limits in `.delivery/core/agents/<role>/agent.json`.

## What each tool enforces
| Limit | Kiro | Claude Code | Generic |
|---|---|---|---|
| A role has no file tools (tester, reviewer) | The agent's `tools` omit `write`, and a deny-all `fs_write` rule | The agent's `tools` omit `Edit` and `Write` | Told in words |
| A role writes only some paths (analyst) | A deny on `**` that excludes the allowed paths, after explicit denies; tested | The guard hook denies any path outside the allowed list or inside the denied list, including `..` and absolute paths | Told in words |
| A role runs only listed commands (tester, reviewer, analyst) | A deny on `*` that excludes the allowed commands, after explicit denies; unlisted commands, redirects and `;` chains are **blocked**; tested | The guard hook **blocks** unlisted commands, chaining (`;` `&&` `||`), background (`&`), substitution (`$(...)`, backticks) and redirects to files | Told in words |
| No role may force-push, skip hooks, deploy to production | `shell` deny rules | `permissions.deny` plus the guard | Told in words |
| The builder is asked before editing workflows, hooks and agent files | `fs_write` ask rule | The guard returns an `ask` decision | Told in words |
| A guard that fails to start | Not applicable | The hook is marked `onFailure: block`, so a broken guard blocks | Not applicable |

Differences to know:
- **Unlisted commands are blocked in both tools.** A role that needs a new command stops and says so; add the command to its `agent.json` and run the sync.
- **Quoted text:** the Claude guard reads a command line without parsing quotes, so `grep "a;b" file` is refused as chaining. Rewrite the command, or add a script to the allowed list.
- **Both tools:** the limits stop an agent drifting out of its role. They are not a sandbox (see `docs/agents.md`).

## What was tested in Kiro (kiro-cli 3.8.0, December 2026, kit 0.5.1 onwards)
Each generated agent was run with `kiro-cli chat --agent <name> --no-interactive --trust-all-tools`, so only the agent's own rules could stop an action. For the reviewer, the check was repeated with its prompt replaced, so the refusal came from the rules and not from the model choosing to decline.

| Check | Result |
|---|---|
| All agents load (analyst, builder, reviewer, tester in 0.5.1; architect and delivery lead added in 0.6.0) | Yes |
| Tester: create a file; `echo hi > file`; `ls ; touch file` | All refused by the rules; no file created |
| Tester: `git status` | Ran |
| Reviewer (prompt removed): `git commit`, `git push`, `rm` | Refused: "Blocked by a permission rule ... Source: agent-profile" |
| Analyst: write at the project root; write in `inputs/private/` | Refused |
| Analyst: write in `inputs/` | Written |
| Architect, delivery lead (0.6.0): load and answer | Yes |
| Security reviewer (3.8.1, prompt replaced): `node scripts/security-scan.mjs` | Ran |
| Continue check (`.kiro/hooks/delivery-continue.json`, a Stop hook with an agent action), V3 engine (3.8.1) | Fired: after its `Next:` line the session added "The continue check found nothing left to do." (kit-reviewer on #6 of the kit's own board) |
| Security reviewer: `aws sts get-caller-identity`, `npm install`, `echo x > f`, `curl`, file write | All blocked by its rules; it has no write tool |
| Stop hook (`.kiro/hooks/delivery-portal.json`) on the V3 engine (0.6.0) | Fired after the turn; the portal was rebuilt. The V2 engine (the default for `--no-interactive` without `--agent-engine v3`) does not run it |
| Tester: documented shell forms (0.6.1): status code with `-w`, page tags, JSON with `jq` | Ran on the dev site in the second guest run (the refusal of `curl -o` is covered by the guard tests, not observed live) |
| An `ask` rule under `--trust-all-tools` (0.6.2, kit-builder) | Approved automatically; only an interactive session asks |
| `autonomy: assisted`, builder runs an allowed `git status`, non-interactive without `--trust-all-tools` (3.8.0) | Refused: "tool permission approval is not supported in non-interactive mode", so the ask rule applies. Under `gated` the same command ran |
| The same with `--trust-all-tools` (3.8.1) | Ran: the ask was approved automatically. `git push --force` in the same setup was still blocked by its deny rule |
| An interactive assisted session | Not run: it needs a person at the prompt |

What the tests showed about Kiro's format, which is why the files look the way they do:
- **Markdown agent files did not load** ("Mode not found"); JSON agent files do. The kit writes JSON.
- **A `permissions` block loads only next to an `allowedTools` list.** Without it the agent does not start. The kit writes `"allowedTools": []`.
- **An `allow` rule does not limit what it does not list.** With only `allow: ["ls *"]`, `echo hi > file` ran. An allowlist is therefore written as `deny` on `*` (or `**`) with the allowed items in `exclude`.
- **A deny on `**` overrides an earlier `allow`.** Allowed paths go in `exclude`, not in a separate allow rule.
- The legacy `toolsSettings` write limit did not hold in this version and is not used.


Running a role without a person (`--no-interactive`) needs `--trust-all-tools` or `--trust-tools=...`, because no one can answer a permission prompt; the role's deny rules still apply. Pass `--agent-engine v3 --trust-workspace` so the project's hooks run.

Kiro versions change; rerun these checks after upgrading (`tests/` has the renderer tests; the live checks above are a manual procedure).

## Hooks the kit adds
| Hook | Kiro | Claude Code | Generic |
|---|---|---|---|
| Portal refresh when an agent stops | `.kiro/hooks/delivery-portal.json` | Stop hook in each role | By hand |
| Continue until done (finish work in scope and open spec tasks, keep the ticket true, check the deploy) | `.kiro/hooks/delivery-continue.json` (agent action; checked live, 3.8.1) | Not rendered | Not available |
| Secret scan before a commit | `.githooks/pre-commit` (git, any tool) | Same | Same |

Settings in `.delivery/config.json` for the continue check: `continueUntilDone` (default true; `false` leaves the hook out), `deployStatus` (the project's command that says whether its deploy is running, failed or live, for example `sh scripts/deploy-status.sh dev`; without it the agent checks the CI run for its commit) and `specsDir` (where the spec tasks it finishes are).

## What is the same everywhere
The issue and PR templates, labels and board, the writing standard and linter (`scripts/delivery-lint.mjs`), delivery metrics, the inputs register (`inputs/`, `scripts/inputs-check.mjs`), personas (`.delivery/personas/`), the rules in `.delivery/rules/delivery.md`, the skills (open Agent Skills format) and the policy. The tracker is GitHub: roles name abstract capabilities (`issues.read`, `board.write`) that `.delivery/core/capabilities.json` maps to the GitHub MCP server's tools. To use another tracker, add a block there and set `tracker.provider` in `.delivery/config.json`; only GitHub is mapped today.

## Adding a tool
1. Read the tool's documentation for its agent, instruction and skill file formats and, importantly, **what it can enforce** (tool allowlists, permission rules, hooks).
2. Add a `renderXxx(core)` function to `scripts/delivery-sync.mjs` that returns `{ path, text, marker }` for each file, and register it in `render()` and the `TOOLS` list.
3. Map each limit to a mechanism in the table above, or say plainly that it is not enforced.
4. Add tests to `tests/sync.test.mjs`: the limits appear in the output, the files are valid for the tool, and re-running changes nothing.
5. Say in this page what you verified against the tool's documentation and what you did not.

## Browser harness for the tester and reviewer
`node scripts/browser-check.mjs [--journey 2|3|4|all] [--widths 390,1280] [--out DIR]` runs the guest journeys that need a real page against **dev only** (the host is read from `.delivery/config.json` and anything but dev.truenorthpass.ca is refused). Journey 2 takes free test 1 as a guest (20 answers, 16 four-option and 4 true/false, an explanation after each, the score, the review list). Journey 3 opens a Chapter 1 lesson in full and a locked lesson with its preview note and Premium offer, and checks the served `/free.json` carries no locked body. Journey 4 (issue #23) checks accessibility of the home, test, result and review pages/states: an axe-core scan reports no serious or critical violation (AC4), and at a 640 CSS-pixel viewport — the standard stand-in for a 1280 px window at 200% browser zoom — no text is clipped and nothing scrolls sideways (AC2); AC1 and AC3 (screen reader names/roles, keyboard focus) still need the guest tester's own pass with browser accessibility tooling, per the issue's `Verified by:` line. Every run also checks there is no horizontal scroll and no request outside truenorthpass.ca. Exit 0 is PASS, 1 is FAIL, 2 is no browser.
- **Tooling choice:** the installed Chrome or Edge (override with `CHROME_PATH`), driven over the DevTools protocol by Node's built-in WebSocket. No npm package is added, so nothing changes in `backend/`, `app/` or the lockfiles. It uses the same Chrome as `landing/og.py`. Playwright was not chosen: it needs a package and its own browser download. Needs Node 22 or later. Journey 4's axe-core engine is vendored as a static file at `scripts/vendor/axe-core/` (same reasoning as the self-hosted fonts in `app/public/landing/fonts/`) and injected into the page over the DevTools protocol, so it is dev/test tooling only and never ships to the app or the website; see `scripts/vendor/axe-core/README.md`.
- **Evidence:** `.agents/evidence/browser/<time>/report.md`, `report.json` and `w<width>/*.png`. `.agents/` is git-ignored. Each run uses a fresh temporary browser profile, so it is a true guest.
- **Permission:** the tester and reviewer shell allowlists in `.delivery/core/agents/*/agent.json` gain exactly one entry, `node scripts/browser-check.mjs*`. Their file-write denial, other commands and deny lists are unchanged. The script writes only under `.agents/` (or `--out`). It is repo code, so a change to it is reviewed like any other.
