# Using the kit with your agentic tool
The kit's roles, rules, skills and policy are written once, tool-neutral, in `.delivery/core/`. `node scripts/delivery-sync.mjs --tool <name>` renders them into the files a tool reads. Switching tools, or using several, means running the sync again; nothing else changes. The board, labels, issue templates, personas, inputs register and scripts are the same for everyone.

## Support
| Tool | Status | What the sync writes | Where limits are enforced |
|---|---|---|---|
| **Kiro** (IDE and CLI) | Format checked against Kiro's documentation | `.kiro/agents/*.md`, `.kiro/steering/delivery.md`, `.kiro/skills/` | By Kiro: each agent's `tools` list and `permissions.rules` |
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
| A role writes only some paths (analyst) | `fs_write` allow and deny rules; other paths ask | The guard hook denies any path outside the allowed list or inside the denied list, including `..` and absolute paths | Told in words |
| A role runs only listed commands (tester, reviewer, analyst) | `shell` allow rules; unlisted commands **ask the person** | The guard hook **blocks** unlisted commands, chaining (`;` `&&` `||`), background (`&`), substitution (`$(...)`, backticks) and redirects to files | Told in words |
| No role may force-push, skip hooks, deploy to production | `shell` deny rules | `permissions.deny` plus the guard | Told in words |
| The builder is asked before editing workflows, hooks and agent files | `fs_write` ask rule | The guard returns an `ask` decision | Told in words |
| A guard that fails to start | Not applicable | The hook is marked `onFailure: block`, so a broken guard blocks | Not applicable |

Differences to know:
- **Unlisted commands:** Kiro asks the person; Claude Code blocks. Blocking is stricter, so a tester that needs a new command stops and asks you to add it to its `agent.json`.
- **Quoted text:** the Claude guard reads a command line without parsing quotes, so `grep "a;b" file` is refused as chaining. Rewrite the command, or add a script to the allowed list.
- **I have not checked how Kiro matches a compound command** (for example `ls; rm x`) against its `shell` rules. Treat Kiro's shell limits for read-only roles as a prompt, not a block, until you have tried it.
- **Both tools:** the limits stop an agent drifting out of its role. They are not a sandbox (see `docs/agents.md`).

## What is the same everywhere
The issue and PR templates, labels and board, the writing standard and linter (`scripts/delivery-lint.mjs`), delivery metrics, the inputs register (`inputs/`, `scripts/inputs-check.mjs`), personas (`.delivery/personas/`), the rules in `.delivery/rules/delivery.md`, the skills (open Agent Skills format) and the policy. The tracker is GitHub: roles name abstract capabilities (`issues.read`, `board.write`) that `.delivery/core/capabilities.json` maps to the GitHub MCP server's tools. To use another tracker, add a block there and set `tracker.provider` in `.delivery/config.json`; only GitHub is mapped today.

## Adding a tool
1. Read the tool's documentation for its agent, instruction and skill file formats and, importantly, **what it can enforce** (tool allowlists, permission rules, hooks).
2. Add a `renderXxx(core)` function to `scripts/delivery-sync.mjs` that returns `{ path, text, marker }` for each file, and register it in `render()` and the `TOOLS` list.
3. Map each limit to a mechanism in the table above, or say plainly that it is not enforced.
4. Add tests to `tests/sync.test.mjs`: the limits appear in the output, the files are valid for the tool, and re-running changes nothing.
5. Say in this page what you verified against the tool's documentation and what you did not.
