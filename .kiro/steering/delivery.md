---
inclusion: always
---
# Delivery rules (board, issues, verification)
How work is tracked in this repo. The method (phases, gates, reviewers) is AI-DLC; these rules cover the GitHub board and the
hand-offs between builder, testers and the owner. Details: `docs/delivery.md`.

## Every change has an issue
- Work starts from an issue (epic, story, task or bug). If none exists, raise one first (`type:*` label, persona and area labels,
  priority). Epics link their spec in `.kiro/specs/<name>/`; stories and tasks are sub-issues of an epic.
- Commits say `Refs #<n>`. **Never** `Fixes #n` or `Closes #n`: they close the issue on push and skip verification.
- The repository is the source of truth. If the board and the repository disagree, fix the board.

## Who works on it
GitHub assignees must be real accounts, so agents are marked with labels:
- `agent:builder`: the builder implements it. `agent:tester`: a tester agent verifies it (the `persona:*` label says which persona).
- Assign the **owner** only where the owner's review, decision or action is required (gates, `owner-action` items). Remove the assignment when
  the owner's part is done. An item with no assignee is for the agents.

## Statuses
Backlog → Ready → In Progress → Testing → Done.
- Builder: moves to In Progress when starting; after the dev deploy passes, comments (commit, deploy run, what to check and how, known
  risks), adds `needs-verification`, moves to **Testing**. Never moves a bug to Done and never closes a bug a tester raised.
- Tester (or the owner): verifies on the deployed dev build, comments the result with the steps, removes `needs-verification`, closes the
  issue and moves it to Done. A failed check goes back to In Progress with the reason.
- Two failed verification rounds on one issue: stop and ask the owner.

## Owner gates (stop and wait)
Requirements and design approval, production release, anything involving money, legal text, accounts, credentials or permissions.
Raise an `owner-action` issue for each and list them in the next status update.

## Status updates
Post a project status update at the end of each work session (skill `status-update`): done, next, verification, risks, needs owner.

## Never
Put secrets, tokens or personal data in issues, comments or commit messages. Release to production without the owner's explicit
instruction.
