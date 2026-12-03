# Autonomy: how much people decide
One setting chooses it: `"autonomy"` in `.delivery/config.json`. Run `node scripts/delivery-sync.mjs` after changing it, and restart agent sessions.

| Level | People decide | Agents do without asking | Fits | AWS scoping matrix |
|---|---|---|---|---|
| `assisted` | Every gate, and every file write and shell command an agent makes, reads included (it asks each time) | Read files, search, read and comment on the tracker | A first project, a regulated codebase, a new team learning the agents | Scope 2: prescribed agency |
| `gated` (default) | Requirements (G1), design (G2), plan (G3), release (G6) | Build, test, review and verify within their role's limits | Most projects: people set direction, agents deliver | Scope 2 to 3 |
| `autonomous` | Release (G6) only, unless handed over too | Everything else, including approving requirements, design and plan; the reviewer decides those gates | A trusted backlog, maintenance work, overnight runs | Scope 3 to 4 |

The levels follow the [AWS Agentic AI Security Scoping Matrix](https://aws.amazon.com/blogs/security/the-agentic-ai-security-scoping-matrix-a-framework-for-securing-autonomous-ai-systems/), which separates **agency** (what an agent may do) from **autonomy** (whether it needs a person to approve). In the kit, agency is each role's limits in `.delivery/core/agents/<role>/agent.json`; autonomy is this setting. Changing the level never widens a role's limits.

## What never changes with the level
- **Role limits.** The tester never writes files; the reviewer never commits. Kiro and Claude Code enforce them (`docs/tools.md`).
- **The never-run list** (`.delivery/core/policy.json`): force-push, skipping hooks, the production deploy commands. It applies to every role at every level.
- **Separation of duties.** An agent never approves its own work: the builder's change is reviewed by the reviewer, the analyst's requirements by the reviewer (in autonomous) or a person.
- **Handing to a person.** An agent stuck after two attempts, or facing a decision outside its role (accounts, credentials, money, legal, production), assigns a person and adds `needs-human`.

`assisted` is a deliberate starting level, for learning how the agents behave or for a regulated codebase, not the steady state: the Agentic AI Lens names routing every action through a person an anti-pattern, because reviewers stop reading what they approve. Move to `gated` once the team trusts the role limits.

The rest is the risk-tiered approval the [AWS Well-Architected Agentic AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentsec04-bp02.html) recommends: reads proceed, routine changes proceed within limits, and the consequential decisions (direction, release, anything irreversible) wait for a person, with the evidence on the ticket.

## Handing over single gates
`"gates"` overrides one gate at a time:
```json
{ "autonomy": "autonomous", "gates": { "G6": "reviewer" } }
```
Each value is `owner` (a person), `reviewer` (the reviewer agent) or `verifier` (whoever the item's `Verified by:` names). In `assisted`, every gate stays with people. The sync reports values it ignores.

## 100% autonomous
For runs with no person involved at all (nightly maintenance, a sandbox, a demo):
1. Set `"autonomy": "autonomous"` and `"gates": { "G6": "reviewer" }`.
2. Let the release happen: remove your production deploy command from `neverRun` in `.delivery/core/policy.json`, **or** keep it there and let the pipeline release on its own after the gate (recommended: the agent merges, your CI deploys).
3. Run the runner on a schedule: `node scripts/delivery-run.mjs` (see `docs/runner.md`), with a token limited to issues, pull requests and the board.
4. Keep the supervision AWS asks for at scope 4: the portal's insights and status updates show what was done, CI and the reviewer stay in the path, the run log is in `.delivery/runs/`, and any person can stop it by labelling an item `needs-human` or setting the level back.

Do this only where a bad release is cheap to undo. People still own what ships.

## How each tool applies it
| | Kiro | Claude Code | Generic |
|---|---|---|---|
| Rules state the level and the gates | Steering file | `CLAUDE.md` imports the rules | `.delivery/rules/delivery.md` |
| `assisted` asks before each write and command | `ask` permission rules (checked live, kiro-cli 3.8.0 and 3.8.1) | The guard hook answers "ask" (unit-tested; not yet run in a live Claude Code session) | Stated in words only |
| Unattended runs (`gated`, `autonomous`) | `kiro-cli chat --no-interactive` | `claude -p --agent` | Not supported |

In an unattended session no one can answer a question. Kiro then refuses an ask rule unless `--trust-all-tools` is given, and with it approves the ask automatically while deny rules still block (the refusal checked live on kiro-cli 3.8.0, the approval on 3.8.1). Claude Code's equivalent (`--permission-mode bypassPermissions`) has not been run live. That is why the runner refuses `assisted`.
