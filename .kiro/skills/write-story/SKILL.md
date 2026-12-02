---
name: write-story
description: Write or refine an epic, story, task or bug so it states an outcome, can be tested and can be signed off. Use before creating any issue, when an issue is vague or too big, and when moving work to Ready.
---

# Write or refine an issue

Read `docs/writing-issues.md` first; it is the standard. This skill is the procedure.

## Choose the type
- Can you say what a person can do afterwards that they could not before, and can someone check it? **Story.**
- A bundle of several such outcomes with measurable results? **Epic.** (Never a topic like "Security".)
- A step with no value of its own (an account, a document, a refactor that unblocks a story)? **Task.**
- Behaviour that breaks a stated requirement? **Bug.**

## Write
1. **Title** states the outcome ("Learner can ..."). No `Story:`/`Epic:` prefix, under 100 characters, no solution.
2. Use the body headings of the template for the type, exactly (the linter reads them):
   - Epic: `## Outcome`, `## Why it matters`, `## Success measures`, `## Scope`, `## Stories`, `## Definition of done`, `## Verification`
   - Story: `## Story`, `## Outcome`, `## Acceptance criteria`, `## Verification`, `## Out of scope`, optionally `## Dependencies and notes`
   - Task: `## Purpose`, `## Done when`, `## Verification`
   - Bug: `## Persona`, `## Build`, `## Steps to reproduce`, `## Expected`, `## Actual`, `## Evidence`, `## Acceptance criteria`, `## Verification`
3. **Acceptance criteria**: 3 to 6 checklist items `- [ ] **AC1** Given ..., when ..., then ...` (or `WHEN ... THE SYSTEM SHALL ...`). Each can fail. At least one
   failure or edge case. No implementation, no vague words.
4. **Verification**: `Verified by:` one or more of `automated`, `tester-agent (persona)`, `reviewer-agent`, `owner`, then `How:` (test names, persona and steps, endpoints).
   Prefer agents. Use `owner` only when an agent really cannot judge it (real money, legal text, an account, a physical device, taste); then add `Why owner:` and the
   `verify:owner` label, and assign the owner.
5. **Size**: if it cannot finish in one bolt, split into thin vertical slices (one journey, one rule, one persona), not by layer.
6. **Labels**: one `type:*`, `persona:*` for who is affected, `area:*`, `priority:*`; `agent:builder` and `agent:tester` for who works and who checks;
   `needs-decision` if the owner must decide first (it then stays out of Ready).
7. Link it as a sub-issue of its parent; add it to the board (Backlog, or Ready when it meets the checklist below).

## Check
Run `node scripts/delivery-lint.mjs --only <number>`. Fix every error. Treat warnings as advice you can defend.
Ready means: outcome title, 3-6 failable criteria incl. an edge case, `Verified by` set, one-bolt size, out of scope written, dependencies linked, no open decision.
