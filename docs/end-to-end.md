# End-to-end agentic delivery
How a piece of work travels from the customer's documents to production in this project: who does each step (an agent or the owner), what it leaves behind, which gate it passes, and where anyone can see it. The method is AI-DLC (Ideation, Inception, Construction, Operation); the delivery kit supplies the roles, the board, the rules and the portal.

```mermaid
flowchart LR
  subgraph Ideation
    S[Source documents] -->|analyst| B[Brief and open questions]
  end
  subgraph Inception
    R[Epics and stories] -->|architect| D[Architecture, ADRs, threat model]
  end
  subgraph Construction
    C[Build: builder] -->|dev deploy| T[Testing] -->|G4 reviewer, G5 verifier| V{Verified?}
  end
  subgraph Operation
    Done[Done] -->|G6 owner only| Prod[Production]
  end
  B -->|G1 owner| R
  D -->|G2 and G3 owner| C
  V -->|no| C
  V -->|yes| Done
  Prod -.->|tester, metrics, incidents| R
```

How much people decide at each gate is one setting (`docs/autonomy.md`); how several people share the work with agents is in `docs/team.md`.

## Who is who
| Role | One line | Can it sign off its own work? |
|---|---|---|
| **analyst** | Turns sources into a cited brief, epics and stories | No: the owner approves requirements |
| **architect** | Keeps architecture, decisions, threat model and runbook true to the code | No: the owner accepts designs |
| **builder** | Builds Ready stories with tests and docs, deploys to dev | No: a named verifier does |
| **tester** | Uses dev as one persona (guest, user, admin), files bugs, verifies fixes | Only fixes it did not build |
| **reviewer** | Checks a change against the acceptance criteria and runs the checks | Only changes it did not make |
| **delivery lead** | Reports status from the tracker's numbers, keeps the RAID log | Cannot change scope or numbers |
| **owner** (a person) | Decides scope, approves gates, releases, handles money, accounts and legal | Yes, and is the only one who releases |

Each role's limits are written once in `.delivery/core/agents/` and enforced by the tool where it can (`docs/tools.md`). An agent that hits a limit stops and says what it needs.

## The journey, step by step
### 1. Sources in (Ideation)
- **Who:** the owner drops the statement of work, sales notes and meeting transcripts in `inputs/sources/` (confidential ones in `inputs/private/`, which git ignores) and registers them in `inputs/INDEX.md`. Then the analyst runs the `intake` skill.
- **Leaves behind:** a source register with ids (S-001 ...), a summary per source, and a brief with goals, users, scope, constraints, risks and **open questions**, every statement citing its source.
- **Gate:** the owner answers the open questions. The analyst does not guess.
- **See it:** portal → Sources and Discovery; lifecycle page → Ideation.

### 2. Requirements (Inception, gate G1)
- **Who:** the analyst drafts epics (outcomes with success measures, citing sources) and stories (As a ... I want ... so that, 3 to 6 Given/When/Then criteria, and a `Verified by:` line). The linter (`node scripts/delivery-lint.mjs`) checks every one.
- **Leaves behind:** issues on the board in Backlog, stories linked under their epic, specs in the spec folder when the work needs one.
- **Gate G1:** the owner approves the requirements. Items that need the owner's call carry `needs-decision`.
- **See it:** portal → Requirements and Traceability (source → epic → story).

### 3. Design (Inception, gate G2)
- **Who:** the architect reads the code and infrastructure and writes or updates the architecture (diagrams as code), a decision record for each choice that is costly to reverse, the threat model (STRIDE per trust boundary) and the runbook (one procedure per alarm). Templates: `docs/_templates/`.
- **Leaves behind:** documents that name only things that exist, and an issue for every gap it finds (a missing control, an alarm without a procedure).
- **Gate G2:** the owner accepts the design. An ADR stays Proposed until then.
- **See it:** portal → Architecture, Security, Operations.

### 4. Plan (gate G3)
- **Who:** the analyst or builder splits epics into stories small enough to build and verify in a few days, and moves them to **Ready** once they meet the Definition of Ready (`docs/writing-issues.md`).
- **Gate G3:** the owner agrees the order. The board's Ready column is the plan.

### 5. Build (Construction)
- **Who:** the builder takes a Ready story, writes the failing test first, builds, updates the docs in the same change, commits with `Refs #n`, and pushes through the project's hooks. Never `Fixes #n`: that would close the story before anyone verified it.
- **Leaves behind:** commits linked to the story, a dev deploy, and a hand-off comment: what changed, how it was checked, what the verifier should look at. The story moves to **Testing** with `needs-verification`.
- **See it:** the issue page in the portal lists its commits; the board shows it in Testing.

### 6. Verify (gates G4 and G5)
- **Who:** whoever `Verified by:` names. **Automated** (the tests), the **reviewer** (reads the change against each criterion and runs the checks), a **tester** as a persona on the dev build, or the **owner** when only a person can judge (`verify:owner` with a reason).
- **Leaves behind:** a verdict comment with a result per criterion and its evidence. If every criterion passes, the verifier closes the issue (Done). If not, it goes back to In Progress with what fails. Bugs a tester finds are filed separately with `found-by:tester-agent`.
- **This is where agents earn their place:** a separate session with no memory of the build checks it, so the builder's view of its own work never decides the outcome.

### 7. Report (every session)
- **Who:** the delivery lead writes `docs/status/<date>.md` from `docs/_templates/status-report.md` and posts the same summary on the board, using the numbers from `scripts/delivery-metrics.mjs`. The status colour comes from fixed rules: no one rounds it up.
- **Automatically:** when an agent stops, a hook rebuilds the delivery portal (`docs/portal.md`). It runs in the Kiro IDE, the Kiro CLI's V3 engine, and Claude Code sessions that use a kit role; elsewhere, rebuild it by hand. The pages are rebuilt each time, and the tracker is re-read at most every 30 minutes, so board numbers can be up to half an hour old.
- **See it:** portal → Overview (status and the latest report), Status and insights (burn-up, flow, forecast, deploy measures), the board's status updates.

### 8. Release (Operation, gate G6)
- **Who:** the owner, and only the owner. The production deploy commands are on the never-run list that applies to every role (`.delivery/core/policy.json`; edit it to name your project's own release commands). Kiro and Claude Code enforce that list; on the generic route the agent is only told.
- **Before:** the epic's stories are Done, the release checklist and runbook are current, owner actions (accounts, keys, payments, legal) are closed.
- **See it:** portal → Status reports (releases), lifecycle → G6.

### 9. Operate and learn
- Testers keep walking the personas on dev, incidents follow the runbook, and every finding becomes an issue on the same board. The loop starts again at step 2.

## What a working session looks like
```
owner:     "analyst: run intake on S-004 and S-005"          → brief updated, 3 open questions for the owner
owner:     answers the questions in the issue
owner:     "builder: take the next Ready P0"                  → tests, code, docs, dev deploy, story in Testing
owner:     "reviewer: verify #47"                             → verdict per criterion; fail: back to In Progress
builder:   adds the missing tests                             → Testing again
reviewer:  second round                                      → pass, closed, Done
owner:     "tester: persona guest, walk the journeys"        → results on the issue, bugs filed
owner:     "delivery lead: status report"                    → docs/status/<date>.md and the board update
(each agent stop, where the tool runs hooks)                  → the portal is rebuilt
```
In Kiro, pick the role in the agent picker or run `kiro-cli chat --agent <role>`. In Claude Code, `claude --agent <role>`. In other tools, point the agent at `.delivery/AGENTS.delivery.md` and name the role.

## Why it can be trusted
- **Separation of duties.** The one who builds never verifies; the one who drafts requirements or a design never approves them; only the owner releases.
- **Limits enforced by the tool where it can.** In Kiro and Claude Code, read-only roles have no file-write tool and an allowlist of commands, and no role can run the never-run list (force-push, skipping hooks, the production deploy). On the generic route the limits are stated, not enforced. What each tool enforces, and what was tested live, is in `docs/tools.md`.
- **An evidence trail for every outcome.** Source id → epic → story → commits → verdict comment → status report. The portal's Traceability page shows the links and where they are missing.
- **Numbers from rules, judgement labelled.** Counts, forecasts and the status colour are computed; the status report is where people (or the delivery lead) add interpretation, marked as such.

## What it is not
- Not unattended. The owner decides at the gates and is the only one who releases; agents ask when a decision is not theirs.
- Not a sandbox. The limits keep an agent in its role; untrusted work still belongs in a container with a token that cannot push.
- Not faster by magic. The measures that matter are on the insights page (cycle time, change failure rate, bugs found by testers versus by users); quote only what it shows.
