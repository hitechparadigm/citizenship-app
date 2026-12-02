---
name: file-bug
description: Raise a well-formed bug on the project board. Use when a defect is found while testing, reviewing or using the product, before fixing or reporting it.
---

# File a bug

1. **Search first.** `search_issues` for the symptom and the URL or screen. If an open issue matches, comment on it (new evidence,
   new build) instead of opening another.
2. **One defect per issue.** Title: what is wrong, where, for whom (under 90 characters, no suspected cause).
3. **Body**, in this order:
   - **Persona** (guest, user or admin) and **build** (commit from the version endpoint, and the date).
   - **Steps to reproduce**, numbered, exact (URLs, inputs, account type, never credentials).
   - **Expected** (cite the requirement or acceptance criterion if one exists) and **Actual**.
   - **Evidence**: status codes, response excerpts, screenshot path or description. No tokens, cookies or personal data.
   - **Impact**: who is affected and how badly.
   - **Notes**: suspected cause, clearly marked as a guess, plus what you ruled out.
   - **Acceptance criteria**: checkable statements that mean "fixed" (they become the verification checklist).
4. **Labels**: `bug`, one `persona:*`, one `area:*`, one `priority:P0|P1|P2`, and `found-by:tester-agent` when an agent found it.
   P0 blocks launch; P1 should be fixed before a campaign; P2 is nice to have.
5. **Board**: add the issue to the project (`projects_write` → `add_project_item`) and set Status to Backlog. If it blocks a story, link
   it in the body (`Blocks #n`).
6. Do not fix it yourself unless you are the builder. Testers stop after filing.
