---
name: status-update
description: Write the dated status report and post the status update on the board at the end of a work session or when the outlook changes. Use after finishing a bolt, a deploy, or a batch of fixes.
---

# Write the status report and post a status update

1. **Gather facts, not impressions.** Run `node scripts/delivery-portal.mjs all` (it refreshes the tracker snapshot and the RAG rules) and `node scripts/delivery-metrics.mjs --weeks 3` (queues, weekly opened and closed, bugs, cycle time, deploy
   frequency, failure rate and lead time) and `sh scripts/delivery-summary.sh --since 1d` (quick counts). List the issues closed or moved since the last update (`list_issues`, `projects_list` → items). Read the last
   update (`projects_list` → `list_project_status_updates`) so you do not repeat it.
2. **Choose the status**: ON_TRACK, AT_RISK, OFF_TRACK, COMPLETE or INACTIVE. AT_RISK when a P0 is open, a deadline is threatened, or
   something waits on the owner for more than a day.
3. **Write the body** (short; numbers must match the board):
   ```
   Done: <what shipped, with #issue numbers>
   Next: <what is planned, in order>
   Verification: <what testers confirmed; what is in Testing>
   Risks: <what could slip and why>
   Needs owner: <owner-action issues, decisions, credentials>
   ```
4. **Write the report** `docs/status/<date>.md` from `docs/_templates/status-report.md` (today's date; update today's file if it exists). The portal shows the newest report on its overview. Only the roles that may write it (delivery lead, builder) do this step; others put the text in the update only.
5. **Post it**: `projects_write` → `create_project_status_update` with `status`, `body` (the report's summary), and `target_date` when there is one.
6. If the board disagrees with the repository (an issue that is done but open, or the reverse), fix the board first, then post.
7. Never put secrets, tokens or personal data in an update.
