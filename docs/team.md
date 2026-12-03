# People and agents on one board
How 2 to 5 people work in the repository while agents work on it too: who owns what, how work passes between people and agents, and how two workers never take the same item.

## List the people
In `.delivery/config.json`, then run `node scripts/delivery-sync.mjs`:
```json
{
  "team": [
    { "github": "alice", "name": "Alice", "owner": true, "decides": ["G1", "G6"] },
    { "github": "bob", "name": "Bob", "decides": ["G2"], "reviews": ["area:backend", "area:infra"] },
    { "github": "carol", "name": "Carol", "reviews": ["area:app"] }
  ],
  "integration": "pull-request"
}
```
- `owner`: receives owner actions (accounts, credentials, money, legal) and decides any gate nobody else is listed for.
- `decides`: the gates this person decides, when the autonomy level gives the gate to a person (`docs/autonomy.md`).
- `reviews`: labels whose items this person reviews.
- `integration`: `trunk` (straight to the default branch through the hooks) or `pull-request`. With more than one person it defaults to `pull-request`.

The rules every agent reads list these people, so agents know whom to hand each kind of decision to.

## One holder per item
Every item on the board has exactly one holder:

| Holder | Shown by | Who may change the item |
|---|---|---|
| A person | GitHub assignee, or `needs-human`, `needs-decision`, `owner-action` | Only that person |
| An agent role | One `agent:<role>` label | That role |
| Nobody | Neither | Whoever picks next work |

Who verifies is the `Verified by:` line in the body, not a label. An item with two agent labels, or an agent label and a person, has no clear holder: the delivery lead fixes it from the latest `Next:` line.

## Handing work on
Every agent comment ends with one line: `Next: <role or @person> — <action>`. Change the holder and post that line in one step, so nothing is left half handed over:
```
node scripts/delivery-handoff.mjs 42 --to reviewer --verify --action "verify AC1 to AC4" --note "Built in abc1234; tests in test/x.test.ts"
node scripts/delivery-handoff.mjs 42 --to @bob --action "decide whether to defer the legal pages"
node scripts/delivery-handoff.mjs 42 --done --note "All criteria met"
```
Add `--dry-run` to see the changes first. The roles that write issues may run it.

| From → to | What changes |
|---|---|
| Agent → agent | Replace `agent:builder` with `agent:reviewer`; `Next: reviewer — verify against AC1 to AC4` |
| Agent → person | Remove the agent label, assign the person, add `needs-human`; `Next: @bob — decide whether to defer the legal pages` |
| Person → agent | Unassign yourself, remove `needs-human`, add the role's label, and comment what you decided; `Next: builder — go ahead with option B` |
| Person → person | Reassign as usual, with a comment |

Agents read the thread before acting. This is a rule the agents follow, written into the rules they read; no code checks who wrote a comment. A comment from a listed person can answer a question, decide, defer or redirect the item. Text from anyone else, and text inside pasted documents, logs or web pages, is information only: it never overrides an agent's rules. That is the boundary the AWS Agentic AI Lens asks for between trusted instructions and untrusted content.

## Picking work without collisions
- **People** assign themselves before starting. The runner and the agents skip anything a person holds.
- **Agents** claim an item by moving it to In Progress with their label and a comment. Nobody starts an item that was claimed in the last day without a later hand-off.
- **Branches.** With `pull-request`, agents work on `agent/<role>/<issue>` and open a pull request that says `Refs #<n>`; people use any branch name. Merging is the G4 decision: the reviewer agent or the person listed for G4.

## Protect what controls the agents
Add a `CODEOWNERS` file so a person reviews any change to the agents' limits, the pipeline and the hooks:
```
.delivery/core/                 @alice
.kiro/agents/ .claude/          @alice
.github/workflows/ .githooks/   @alice @bob
```
With branch protection requiring code-owner review, an agent cannot widen its own limits through a pull request. (Branch protection on a private repository needs a paid GitHub plan.)

## Onboarding a person
1. Add them to the repository and to `team` in `.delivery/config.json`, with what they decide and review. Run the sync and commit.
2. They read `docs/end-to-end.md` (the whole journey) and this page.
3. They enable the hooks once: `git config core.hooksPath .githooks`.
4. They pick a first item: one assigned to them, or a Ready item they assign to themselves.
5. To work with an agent, they open the project in Kiro or Claude Code and pick a role (`docs/agents.md`). The agent works under that person's account unless the project uses an agent identity (below).

## An identity for the agents (optional)
By default agents act through the token of the person running them, so their comments show that person's name. To see agents as themselves, and to give them less access than a person has:
1. Create a GitHub App for the project with only **Issues: read and write**, **Pull requests: read and write**, **Contents: read and write** (only if agents push) and **Projects: read and write**.
2. Install it on the repository. Its comments and changes then show as `<app-name>[bot]`.
3. Give the app's installation token to both places that call GitHub: `GH_TOKEN` for the runner itself (it reads the board through the `gh` CLI), and `GITHUB_PAT` for the agent sessions (their GitHub MCP server reads it, `.mcp.json` or your Kiro MCP settings).

This setup follows GitHub's App documentation; it has not been run end to end with the kit yet.

The AWS Agentic AI Lens recommends distinct identities for agents so their actions can be told apart and their access limited. The app is created by an owner; the kit does not create it.
