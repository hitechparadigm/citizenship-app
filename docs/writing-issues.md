# Writing epics, stories, tasks and bugs
One standard for every issue, for people and agents. `scripts/delivery-lint.mjs` checks the structure; the rules below are what the checks are for.

## The hierarchy
| Level | Is | Size | Done when |
|---|---|---|---|
| **Epic** | An outcome worth delivering: who can do or have what, and how we will know | Several stories; days to weeks | Every story is Done and every success measure is met |
| **Story** | One slice of value a person can use, testable and signable on its own | Finished inside one work session ("bolt") | Every acceptance criterion passes and the Definition of Done holds |
| **Task** | A step with no value of its own: an enabler, an account, a document | Hours | Its "done when" is checked |
| **Bug** | Behaviour that breaks a stated requirement | Small | The fix is verified against the bug's criteria |

A story is not a task with a nicer title. If you cannot say what a person can do afterwards that they could not before, it is a task. If nobody can check it, it is not finished work.

## Traceability to sources
Epics (and stories that carry a requirement) cite the source ids they come from, such as `Sources: S-002, S-005` (register: `inputs/INDEX.md`). Cite ids and summarise; never paste confidential text, prices or personal data into an issue. A requirement with no source is marked `assumption` and names who must confirm it.

## Titles
- Epic and story titles state the outcome: **"Learner can pay with a card and get Premium within a minute"**, not "Stripe integration" or "Payments".
- No type prefix (`Epic:`, `Story:`): the label says it. No solution in the title ("Add Redis cache").
- Under 100 characters. Tasks may start with a verb ("Create the dev test accounts").

## Epic
```
## Outcome            who can do or have what (1-2 sentences, a result, not work)
## Why it matters     the problem and who feels it
## Success measures   2-6 observable results, each with how it is checked
## Scope              In / Out
## Stories            the planned stories; every success measure is covered by one
## Definition of done  all stories Done, every measure met with evidence linked
## Verification       Verified by: ...  How: ...
```
An epic is a bucket of outcomes, never a topic ("Security", "Misc"). If you cannot write a measure, you do not yet have an epic.

## Story
```
## Story              As a <persona>, I want <capability>, so that <benefit>.
## Outcome            what exists or is true when it is Done
## Acceptance criteria 3-6 pass/fail statements (AC1, AC2 ...)
## Verification       Verified by: ...  How: ...
## Out of scope       what it deliberately does not do
## Dependencies and notes
```
**Check it with INVEST:** Independent (can ship without another story, or the dependency is named), Negotiable (says what, not how), Valuable (a person benefits), Estimable (clear enough to size), Small (one bolt), Testable (every criterion can fail).
If it fails *Small*, split it into thin **vertical slices** that each deliver something usable (one journey, one rule, one persona), never into "backend", "frontend" and "tests".

### Acceptance criteria
- 3 to 6, each pass/fail, each about behaviour someone can observe. They belong to this story only.
- **Given / When / Then** for behaviour: `Given a free account with 3 coach questions used, when it asks a 4th, then the request is refused with the limit message and the model is not called.`
- **EARS** for rules: `WHEN a refund is reported THE SYSTEM SHALL end the entitlement and record why.`
- No implementation ("uses Redis"), no vague words ("fast", "user-friendly", "works properly", "etc."), no "and also" bundles: one criterion, one reason to fail.
- Include at least one failure or edge case (refused, empty, parallel, wrong persona), not only the happy path.

### Acceptance criteria are not the Definition of Done
Criteria are specific to the story. The **Definition of Done** applies to every story and is not repeated in it:
- Every acceptance criterion passed, with evidence (test names, a run, a build commit).
- Tests added at the right level and passing in CI; a bug fix has a regression test that fails without the fix.
- Deployed to dev; smoke test passes.
- Docs and the spec describe what exists now (the docs check passes).
- No secrets, tokens or personal data in code, logs, issues or comments.
- Issue moved to Done by its verifier, not by its builder.

## Who verifies, and how
Every story, task, bug and epic says **`Verified by:`** one or more of:
| Verifier | Use when | Evidence |
|---|---|---|
| `automated` | Behaviour is covered by tests that run in CI | Test names and the CI run |
| `tester-agent (persona)` | A person using the deployed dev environment can observe it | The tester's verification comment: build, steps, results |
| `reviewer-agent` | Correctness depends on reading the change against the criteria (logic, security, data handling) | The reviewer's verdict, linked |
| `owner` | Only the owner can judge or act: real money, legal text, an account or credential, a physical device, a product decision, taste | The owner's comment. **Requires `Why owner:` and the `verify:owner` label** |

An agent verifier is a real sign-off. The owner is assigned only to what needs the owner. Combine verifiers when it helps (`automated` for the rule, `tester-agent (user)` for the journey). A builder never verifies its own work. A decision the owner has to make before work can start gets the `needs-decision` label and stays out of Ready.

## Tasks
```
## Purpose       what it unblocks (a story or outcome)
## Done when     checkable results, not activities ("Both accounts show limit 100", not "Ask AWS")
## Verification  Verified by: ...
```
Owner steps (accounts, keys, consoles) are tasks with the `owner-action` label and the owner assigned. A story that depends on one links it as a blocker.

## Bugs
Persona, build, exact steps, expected (cite the criterion), actual, evidence, acceptance criteria for "fixed", `Verified by`. One defect per issue. A known defect found by reading code is a bug too.

## Security findings
A bug the security reviewer files (`found-by:security-agent`) has its own shape, checked by the linter:
```
## Finding          what is wrong, with Severity (critical, high, medium, low) and Priority; whether it blocks the release
## Evidence         the scanner and rule, file and line, or the code path; why no recorded decision covers it
## Guidance broken  the AWS Well-Architected area, Agentic AI Lens practice, OWASP or CIS id
## Suggested fix    the change, or the decision the owner could record instead
## Verification     Verified by: automated (the scanner no longer reports it) ...  How: ...
```
## Before and after
| Weak | Strong |
|---|---|
| Title: "Admin hardening". Body: "Validate ids, fix pricing" | **Admin cannot change data it was not meant to**. AC1 Given an admin request whose user id is not a Cognito id, when it is sent, then 400 and nothing is written. AC2 Given a pricing body with a `pk`, when saved, then only `CONFIG/pricing` changes. |
| "Improve accessibility" | **Learner using a screen reader can complete a free practice test on the web**. AC1 Given a screen reader, when the learner starts a test, then every control has an accessible name and role. AC2 Given 200% zoom, then no text is clipped and nothing scrolls sideways. |
| "Write tests for payments" (story) | A *task* under the payments epic: "Cover grants and trials with tests that fail on the old code", done when listed scenarios exist and fail without the fix. |
| "Later: SES, WAF, Apple sign-in, SDK upgrade" | Four separate items, each with its own outcome, or none. A grab-bag cannot be tested or finished. |
| "Make it fast" | "Given 50 concurrent requests, when ..., then p95 under 500 ms" |

## Refinement checklist (Definition of Ready)
- [ ] Title states an outcome; the story reads as As a / I want / so that
- [ ] 3-6 criteria, each can fail, at least one edge or failure case
- [ ] `Verified by` names who and how; owner only with a reason
- [ ] Small enough for one bolt, or split
- [ ] Out of scope written; dependencies linked
- [ ] No open decision (otherwise `needs-decision`)
