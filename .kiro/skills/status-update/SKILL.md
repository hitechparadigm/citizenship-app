---
name: status-update
description: Post a project status update on the GitHub board at the end of a work session or when the outlook changes. Use after finishing a bolt, a deploy, or a batch of fixes.
---

# Post a status update

1. **Gather facts, not impressions.** Run `node scripts/delivery-metrics.mjs --weeks 3` (queues, weekly opened and closed, bugs, cycle time, deploy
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
4. **Post it**: `projects_write` → `create_project_status_update` with `status`, `body`, and `target_date` when there is one.
5. If the board disagrees with the repository (an issue that is done but open, or the reverse), fix the board first, then post.
6. Never put secrets, tokens or personal data in an update.
