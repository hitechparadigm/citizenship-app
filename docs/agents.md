# Agents, skills and who does what
The kit defines seven roles. They are written once, tool-neutral, in `.delivery/core/agents/<name>/` (`agent.json` for access, `prompt.md` for the job). `scripts/delivery-sync.mjs` renders them for the tool you use; see `docs/tools.md` for how each tool enforces the limits.

| Role | Job | Reads | Writes | Cannot |
|---|---|---|---|---|
| **analyst** | Turns source documents into a cited brief, open questions, and draft epics and stories | `inputs/`, issues, specs | `inputs/`, the spec folder, `docs/`, issues and sub-issues | Change code, pipelines or agents; approve anything; copy private sources into the repository |
| **architect** | Keeps architecture, decision records, threat model and runbook true to the code and infrastructure; files gaps as issues | The repository, issues | `docs/` (not status reports) and the spec folder | Change code, infrastructure, pipelines or agents; commit; approve its own design |
| **delivery lead** | Writes the dated status report and the board update from the tracker's numbers, keeps the RAID log, chases the owner queue | Issues, board, metrics, the portal | `docs/status/`, docs/raid-log.md, issue comments, board status | Change code, scope, priorities or acceptance criteria; decide a gate |
| **security reviewer** | Runs the installed scanners (AWS Automated Security Helper, gitleaks, npm audit, checkov, semgrep), checks the threat model against the code, reviews changes labelled `needs-security-review`, files findings | The repository, scan results, issues | Issue comments and findings as issues | Write files, install anything, run cloud commands, fix code, accept a risk. It may read the web (advisories and the AWS guidance its findings cite) and write issues (to file findings) |
| **builder** | Implements Ready issues with tests and docs, deploys to dev, hands off to Testing | The repository, issues, board | Code, tests, docs, commits that say `Refs #n` | Release to production, skip hooks, force-push, close what it built |
| **tester** | Uses the deployed dev environment as one persona (guest, user, admin), files bugs, verifies fixes | Dev environment, issues, personas | Issues and comments only | Write files, commit, deploy, touch cloud accounts or production |
| **reviewer** | Reads a change against an issue's criteria, runs the project's checks, gives a verdict per criterion | The repository, issues | Issue comments and board status only | Write files, commit, deploy, run cloud or `gh` commands |
| **Owner** (you) | Decides what to build, approves requirements and design, releases to production, handles accounts, credentials, money and legal | Everything | Everything | |

## How they hand work to each other
```
inputs/sources  --analyst-->  brief.md + open questions  --owner answers/approves-->  epics, stories (Backlog -> Ready)
Ready  --builder-->  In Progress -> dev deploy -> Testing (needs-verification)
Testing  --verifier named in "Verified by:" (automated | tester | reviewer | owner)-->  Done, or back to In Progress
Done epic  --owner-->  release to production
design change  --architect-->  docs, ADR (Proposed)  --owner accepts (gate G2)-->  ADR Accepted
end of session  --delivery lead-->  docs/status/YYYY-MM-DD.md + board update;  every agent stop  --hook-->  portal refreshed
```
A builder never verifies its own work. The analyst never approves its own requirements, and the architect never accepts its own design. The owner is assigned only where a decision, an action or a sign-off is theirs.

## Skills (procedures any role can load)
Skills use the open Agent Skills format (a folder with a `SKILL.md`), so the same files work in every tool that supports it.
| Skill | Used by | Does |
|---|---|---|
| `intake` | analyst | Register new sources, summarise them, update the brief with citations, list conflicts and questions |
| `write-story` | analyst, builder | Write or refine an epic, story, task or bug to `docs/writing-issues.md` |
| `file-bug` | tester, reviewer | Raise a complete bug with persona, build, steps and evidence |
| `verify-fix` | tester, reviewer | Verify an issue against its criteria and record the verdict |
| `status-update` | delivery lead, builder | Write `docs/status/<date>.md` and post the board update, with the numbers from the scripts |
| `security-review` | security reviewer | Scan, triage, check the threat model and the agents' limits, file findings with the guidance they break |
| `architecture-docs` | architect | Write or update the architecture, an ADR, the threat model or the runbook from the repository's facts |

## Changing a role
Edit `.delivery/core/agents/<name>/agent.json` (limits) or `prompt.md` (job), then run `node scripts/delivery-sync.mjs`. Never edit the rendered files (`.kiro/agents/`, `.claude/agents/`, `.delivery/roles/`): the next sync overwrites any file it generated and writes a `.kit-new` beside any it did not. `.delivery/core/policy.json` lists commands no role may ever run; add your project's own (a production deploy command, a destructive migration).

Add a role by copying a folder under `.delivery/core/agents/`, narrowing its access, and running the sync. Name it in `Verified by:` or the label list if it signs work off.

## Why these seven and not more
Each role exists because a separate role gives a separate check: the analyst keeps requirements traceable, the architect keeps the documents honest about the system, the builder writes and cannot self-accept, the tester sees only the deployed product, the reviewer sees only the change and the criteria, the delivery lead reports numbers it cannot change, and the security reviewer judges the controls it did not build, from scanner evidence. A release manager or support role can be added when the work needs one.

The documents the architect and the delivery lead write are what the delivery portal publishes (`docs/portal.md`). Templates are in `docs/_templates/`.

## Honest limits
- **A limit is only as strong as the tool that carries it.** `docs/tools.md` has the table. Where a tool cannot enforce a limit, the role file states it in words and the rules ask the agent to hold itself to it.
- **A shell can write files by means no pattern list foresees**, and `cat` or `grep` can read secrets. The guard and the permission rules stop an agent drifting out of its role; they are not a sandbox. Run untrusted work in a container, and give testers a token that cannot push.
- **Tracker tools are allowed by name, not by argument.** A role that may write issues can close any issue. The rules in `.delivery/rules/delivery.md` and the board history are the control and the audit trail.
- **Agent files are read when a session starts.** Restart the session after you change or regenerate one.
