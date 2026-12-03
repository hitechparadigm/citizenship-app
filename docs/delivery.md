# How this project is delivered
This repo uses the [agentic delivery kit](https://github.com/hitechparadigm/agentic-delivery-kit): AI agents do the work, the
owner decides at gates, and a GitHub project board shows the state. The method is AWS's
[AI-DLC](https://github.com/awslabs/aidlc-workflows) (Inception, Construction, Operations, with human approval gates). The kit adds
the roles, the board, the persona testers, the hand-off rules and the delivery portal. **Start with [end-to-end.md](end-to-end.md)**: how a piece of work goes from the customer's documents to production, step by step.

## Where things are
| What | Where |
|---|---|
| The board | [True North Pass: Delivery](https://github.com/users/hitechparadigm/projects/4) (project number 4 in `.delivery/config.json`) |
| Rules every role follows | `.delivery/rules/delivery.md` (rendered from `.delivery/core/`; Kiro loads `.kiro/steering/delivery.md`) |
| Roles and their limits (analyst, architect, builder, tester, reviewer, security reviewer, delivery lead) | `.delivery/core/agents/` (the source), `.kiro/agents/` (rendered for Kiro); see `docs/agents.md` and `docs/tools.md` |
| Personas and test accounts (variable names only) | `.delivery/personas/` |
| Reusable procedures | `.delivery/core/skills/` (`intake`, `write-story`, `file-bug`, `verify-fix`, `status-update`, `architecture-docs`), rendered into `.kiro/skills/` |
| Source documents (SOW, notes, transcripts) and their register | `inputs/`, `node scripts/inputs-check.mjs` |
| How to write epics, stories, tasks and bugs (and the checks) | `docs/writing-issues.md`, `node scripts/delivery-lint.mjs` |
| Issue and PR templates | `.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md` |
| Specs (requirements, design, tasks) | `.kiro/specs/` |
| Counts and delivery metrics for a status update | `sh scripts/delivery-summary.sh`, `node scripts/delivery-metrics.mjs` |
| Delivery portal (requirements, architecture, security, operations, status and insights, AI-DLC lifecycle) | `node scripts/delivery-portal.mjs all`, then open `.delivery/portal/site/index.html`; refreshed by `.kiro/hooks/delivery-portal.json` whenever an agent stops. See `docs/portal.md` |
| Status reports and templates (architecture, ADR, threat model, runbook, RAID log) | `docs/status/`, `docs/_templates/` |
| How much people decide (autonomy level: gated) | `docs/autonomy.md`; `autonomy` in `.delivery/config.json` |
| People and agents together (one holder per item, `Next:` lines) | `docs/team.md` |
| Delivering board items unattended | `node scripts/delivery-run.mjs --dry-run`, `docs/runner.md` |
| Security review (scanners, findings) | `node scripts/security-scan.mjs`, the security-reviewer role |

## Flow
Epic (intent, links its spec) → stories (acceptance criteria) → tasks. Status: Backlog → Ready → In Progress → Testing → Done.
The builder moves work to **Testing** after a dev deploy and comments what to check. The verifier named in `Verified by:` (automated
tests, the reviewer agent, a tester agent as a persona, or the owner) checks it and closes the issue, or sends it back. Commits say `Refs #n`, never `Fixes #n`. Production is released only when the owner says so.

## Tools
The roles, rules and skills are tool-neutral (`.delivery/core/`); `node scripts/delivery-sync.mjs --tool kiro` renders them for Kiro, and `--tool claude` for Claude Code, so the project can be worked from either. `docs/tools.md` says what each tool enforces. Edit the source, never the rendered files.

## Sign-off
An epic, story, task or bug is signed off by whoever can validate it, named in its `Verified by:` line: automated tests in CI, a tester agent on the dev build, or a
reviewer agent reading the change against the criteria. **A human is not required.** The owner signs off only what an agent cannot judge (real money, legal text, an
account or credential, a physical device, taste); those issues say why (`Why owner:`) and carry the `verify:owner` label.

## Who works on what
Agents cannot be GitHub assignees, so issues carry labels: `agent:builder` (the builder implements it) and `agent:tester` (a tester agent verifies it; the
`persona:*` label says as whom). **The owner is assigned only where the owner's sign-off, a decision (`needs-decision`) or an action (`owner-action`) is required.** An issue with no assignee is for the agents. The board's *Waiting on the owner* view shows the owner's queue.

## Seeing progress and pace
- **Board views** (project page): *Board* (by Status, epics hidden), *All work (table)*, *Waiting on the owner*.
- **Status updates** on the project page: one per work session (done, next, verification, risks, needs owner).
- **Insights charts** (project page, top right; created in the UI): burn up, status now, bugs over time, owner queue versus agent queue. Chart recipes are in the kit's
  board guide. GitHub does not record time spent per status and has no burn-down.
- **Metrics from the repository:** `node scripts/delivery-metrics.mjs --weeks 4` prints opened and closed per week, bugs, queues, cycle time, deploy frequency,
  failed-deploy rate and commit-to-deployed lead time. Early numbers are small; read trends.

## Project specifics
- **Environments:** testers use dev only (`dev.truenorthpass.ca`). Production is released by the owner through Actions → Deploy prod (`docs/ci-cd.md`).
- **Test accounts:** dev-only accounts whose credentials are environment variables named in each persona file. Admin sign-in needs TOTP; an agent gets that secret only if the owner decides so, and never for production.
- **Dev limits that affect testing:** the AI coach has a shared cap of 500 questions a day on dev (`docs/security.md`); Stripe is in test mode.
- **Area labels:** `area:app`, `area:backend`, `area:infra`, `area:content`, `area:website`, `area:coach`, `area:pipeline`.
- **Owner-only items** are labelled `owner-action` and also listed in `docs/launch-checklist.md`.
- **Method:** the work so far followed spec-driven development with human gates (`.kiro/specs/`), which is AI-DLC in spirit. It was not run on AWS's AI-DLC workflow engine
  (`awslabs/aidlc-workflows`); a trial on one unit is planned (see the roadmap) so the showcase can include its audit trail.
