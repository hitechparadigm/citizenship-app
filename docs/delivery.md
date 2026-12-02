# How this project is delivered
This repo uses the [agentic delivery kit](https://github.com/hitechparadigm/agentic-delivery-kit): AI agents do the work, the
owner decides at gates, and a GitHub project board shows the state. The method is AWS's
[AI-DLC](https://github.com/awslabs/aidlc-workflows) (Inception, Construction, Operations, with human approval gates). The kit adds
the board, the persona testers and the hand-off rules.

## Where things are
| What | Where |
|---|---|
| The board | [True North Pass: Delivery](https://github.com/users/hitechparadigm/projects/4) (project number 4 in `.delivery/config.json`) |
| Rules the builder follows | `.kiro/steering/delivery.md` |
| Tester agent and its limits | `.kiro/agents/tester.md` |
| Personas and test accounts (variable names only) | `.delivery/personas/` |
| Reusable workflows | `.kiro/skills/` (`file-bug`, `verify-fix`, `status-update`) |
| Issue and PR templates | `.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md` |
| Specs (requirements, design, tasks) | `.kiro/specs/` |
| Counts for a status update | `sh scripts/delivery-summary.sh` |

## Flow
Epic (intent, links its spec) → stories (acceptance criteria) → tasks. Status: Backlog → Ready → In Progress → Testing → Done.
The builder moves work to **Testing** after a dev deploy and comments what to check. A tester agent (or the owner) verifies on the
dev build and closes the issue. Commits say `Refs #n`, never `Fixes #n`. Production is released only when the owner says so.

## Project specifics
- **Environments:** testers use dev only (`dev.truenorthpass.ca`). Production is released by the owner through Actions → Deploy prod (`docs/ci-cd.md`).
- **Test accounts:** dev-only accounts whose credentials are environment variables named in each persona file. Admin sign-in needs TOTP; an agent gets that secret only if the owner decides so, and never for production.
- **Dev limits that affect testing:** the AI coach has a shared cap of 500 questions a day on dev (`docs/security.md`); Stripe is in test mode.
- **Area labels:** `area:app`, `area:backend`, `area:infra`, `area:content`, `area:website`, `area:coach`, `area:pipeline`.
- **Owner-only items** are labelled `owner-action` and also listed in `docs/launch-checklist.md`.
- **Method:** the work so far followed spec-driven development with human gates (`.kiro/specs/`). It was not run on AWS's AI-DLC workflow engine. See the roadmap item for trialling it.
