# The runner: delivery with no person in the session
`scripts/delivery-run.mjs` takes the next items agents hold on the board and runs the right role on each, one item per session, in Kiro or Claude Code. It is how the `gated` and `autonomous` levels (`docs/autonomy.md`) run overnight or on a schedule.

```
node scripts/delivery-run.mjs --dry-run       show what it would do, change nothing
node scripts/delivery-run.mjs                 work up to 3 items
node scripts/delivery-run.mjs --max 1 --only 42 --tool claude --timeout 20
```

## What it picks
1. Items waiting for verification (`needs-verification`), so finished work is checked before new work starts.
2. Then items an agent holds (one `agent:<role>` label).
3. Then items nobody holds whose board Status is **Ready**, for the builder (`runner.defaultRole` changes it).

Within each group: P0 before P1 before P2, then oldest first. A Ready P0 nobody holds therefore waits behind a P2 an agent is already working on: finish what is started first.

It runs the role named by the item's label. The latest `Next:` line must agree: if it names another role, a person (`Next: @alice — …`) or `none`, the item is skipped and the reason printed.

## What it never touches
- An item a person holds: assigned to anyone, or labelled `needs-human`, `needs-decision` or `owner-action`.
- An epic, a closed item, an item with two agent labels, or a role the project does not define.
- Anything at the `assisted` level: there a person approves every action, which cannot happen unattended. The runner exits.

## One session
The role gets one instruction: work on this issue only, read the issue and its comments first, and stop with a new comment that ends with a `Next:` line and a holder that matches it. The session runs the role with its normal limits and the never-run list; the runner adds no access.

| Tool | Command |
|---|---|
| Kiro | `kiro-cli chat --no-interactive --agent-engine v3 --trust-workspace --trust-all-tools --agent <role> "<instruction>"` |
| Claude Code | `claude -p --agent <role> --permission-mode bypassPermissions "<instruction>"` (the guard hook still applies the role's limits) |

`--trust-all-tools` and `bypassPermissions` skip questions nobody could answer; they do not lift deny rules (tested in Kiro: `docs/tools.md`). The Claude Code command follows Anthropic's documentation and has not been run live yet.

A session **succeeded** when the item gained a comment with a `Next:` line, or was closed. Output goes to `.delivery/runs/<time>-<issue>-<role>.log` (git ignores it). After **two failed sessions in a row** the runner stops; read the logs and hand the items to a person if needed. Exit code: 0 all done, 1 a session failed, 2 it could not run.

## Settings
In `.delivery/config.json`:
```json
{ "runner": { "tool": "kiro", "max": 3, "timeoutMinutes": 30, "defaultRole": "builder" } }
```
Without `tool`, it uses Kiro when the project has a `.kiro/` folder, Claude Code otherwise.

## On a schedule
`docs/_templates/delivery-run.workflow.yml` runs it on weekday mornings in GitHub Actions, one runner at a time, and keeps the logs as an artifact. Before turning it on:
- Give the agents their own identity and a token limited to issues, pull requests and the board (`docs/team.md` → An identity for the agents), not a person's token.
- Fill in the step that installs the agent CLI, pinned to a version. The template fails on purpose until you do.
- Use `"integration": "pull-request"` so every change passes CI and a review before it reaches the default branch.

## Stopping it
Label an item `needs-human` to take it out of the runner's reach, set `"autonomy": "assisted"` to stop all unattended work, or turn the workflow off.
