# The delivery portal
A static website with what the project has decided, built and learned: requirements and stories, architecture, security, operations, status and insights, and the AI-DLC lifecycle with its gates. `scripts/delivery-portal.mjs` builds it from the repository and the tracker. It is a view: change the sources, never the pages.

```
node scripts/delivery-portal.mjs all                       read the tracker, then build .delivery/portal/site/
node scripts/delivery-portal.mjs build --audience client   build .delivery/portal/site-client/ from the saved snapshot (no network)
node scripts/delivery-portal.mjs snapshot                  only read the tracker
```
Open `.delivery/portal/site/index.html` in a browser. Git ignores everything under `.delivery/portal/`.

## When it refreshes
- **Every time an agent stops.** The kit installs a Stop hook for Kiro (`.kiro/hooks/delivery-portal.json`, IDE and CLI) and for each Claude Code role (in `.claude/agents/<role>.md`). It runs `node scripts/delivery-portal.mjs all --max-age 30m --hook`: the tracker is read at most every 30 minutes, the pages are rebuilt every time (under a second), nothing is printed back to the agent, and the result is written to `.delivery/portal/last-run.txt`. A failure never fails the agent's turn.
- **On demand**, with the commands above. The delivery lead runs `all` before every status report.
- **In CI**, if you publish it (below).

Turn the hook off with `"refresh": "off"` in `.delivery/portal.json`. A project that does not use the portal at all can set `"portal": false` in `.delivery/config.json`; the sync then leaves the hooks out.

Where the hook runs: the Kiro IDE and the Kiro CLI's V3 engine (tested in kiro-cli 3.8.0; the CLI asks you to trust the workspace first), and Claude Code when one of the kit's roles is the session or a subagent. The Kiro CLI's V2 engine and the generic route run no hooks: refresh by hand there.

## Pages
| Page | What it shows | Comes from |
|---|---|---|
| Overview | Status (RAG) with the rule that set it, headline numbers, lifecycle progress, epics with progress, what waits on the owner, the latest status report | Tracker, deploy runs, `docs/status/` |
| Status and insights | Work by status, burn-up, opened and closed per week, a throughput forecast, oldest work in progress, quality, DORA measures, queues per role | Tracker, deploy runs (`lib/stats.mjs`, the same numbers as `delivery-metrics.mjs`) |
| Requirements | Epics with their outcome and stories, items not under an epic, specifications | Tracker, the spec folder |
| One page per issue | The issue as written, its sub-issues, commits that say `Refs #n`, the writing-standard check | Tracker, git |
| Traceability | Source, epic, item, status, verifier, commits, standard; percentages for each link | `inputs/INDEX.md` ids cited in issues (`Sources: S-001`) |
| Lifecycle (AI-DLC) | The artifacts each phase should leave (present or missing) and gates G1 to G6 with their evidence | Repository and tracker; records from the AI-DLC workflow engine under `aidlc/` when present |
| Discovery, Architecture, Security, Operations, Ways of working | The documents of each section, rendered, with ADRs listed by status; missing documents are named | `docs/`, `docs/decisions/` |
| Status reports | The newest report in full, older ones folded; releases | `docs/status/`, GitHub releases |
| Sources (internal only) | The source register: id, type, date, sensitivity, status | `inputs/INDEX.md` only |

## Who writes what it shows
The portal looks for these documents by default (change the list in `.delivery/portal.json`). A missing one is named on its section page and on the lifecycle page.

| Section | Default documents | Role | Template |
|---|---|---|---|
| Discovery | inputs/brief.md, docs/raid-log.md | analyst, delivery lead | `inputs/_templates/brief.md`, `docs/_templates/raid-log.md` |
| Requirements | Epics and stories, the spec folder's requirements, design and tasks | analyst | The issue forms, `docs/writing-issues.md` |
| Architecture | docs/architecture.md, docs/data-model.md, docs/api.md, ADRs in docs/decisions/ | architect | `docs/_templates/architecture.md`, `docs/_templates/adr.md` |
| Security | docs/security.md, docs/threat-model.md | architect | `docs/_templates/threat-model.md` |
| Operations | docs/operations.md, docs/runbook.md, docs/ci-cd.md, docs/environments.md | architect | `docs/_templates/runbook.md` |
| Status | One report a day in `docs/status/`, and the board updates | delivery lead | `docs/_templates/status-report.md` |

## Two audiences
`--audience internal` (default) shows everything. `--audience client` is for sharing with a customer: it leaves out the sections marked internal (by default Discovery, Security and Operations), tasks and bugs (only epics and stories), assignees, the owner queue, the per-role queues, AI-DLC engine records and the source register. A link from a client page to an internal document is shown as plain text. Read the client site before you send it: the documents you publish are your choice.

## Configuration
`.delivery/portal.json` is optional; without it the defaults apply. The repository and project number come from `.delivery/config.json`.
```json
{
  "title": "Delivery portal",
  "deployWorkflow": "Deploy",
  "statusDir": "docs/status",
  "clientIssueTypes": ["epic", "story"],
  "diagrams": "auto",
  "refresh": "on-stop",
  "sections": [
    { "id": "architecture", "title": "Architecture", "phase": "Inception", "audience": ["internal", "client"], "docs": ["docs/architecture.md"], "adrDir": "docs/decisions" }
  ]
}
```
`sections` replaces the default list entirely. `deployWorkflow` is the GitHub Actions workflow whose runs count as deploys. `diagrams: "auto"` renders Mermaid blocks to SVG when the Mermaid CLI (`mmdc`) is installed and shows the source otherwise; `"off"` always shows the source. To draw them, install it once without its own browser: `PUPPETEER_SKIP_DOWNLOAD=1 npm install -g @mermaid-js/mermaid-cli`. The portal then uses an installed Chrome, Edge or Chromium (or `PUPPETEER_EXECUTABLE_PATH`). Rendered diagrams are cached by content in `.delivery/portal/diagram-cache/`: the first build takes a few seconds per diagram, and later builds render only the diagrams that changed. An SVG that contains a script, an event-handler attribute or a `javascript:` link is never used.

## What it reads, and what it never does
- **Reads:** files under the paths above, `git log`, and through `gh` (GraphQL) the repository's issues with labels, parents and board status, the deploy workflow's runs and the releases. Board status needs a token with `read:project`; without it, status is derived from state and labels and the page says so.
- **Offline build:** `build` uses only the saved `snapshot.json`. If the tracker cannot be read, the last good snapshot is kept and marked stale.
- **Never reads `inputs/private/`.** Links into it are not rendered, and the register's notes are not published.
- **No JavaScript.** Pages carry a Content-Security-Policy that allows only the site's own stylesheet and images, load nothing from other sites and are marked `noindex`. Markdown and issue text are rendered by `lib/markdown.mjs`, which escapes all HTML and keeps only http(s), mailto and relative links. Charts are inline SVG.
- **No numbers from a model.** RAG, forecasts and every count come from fixed rules in `lib/stats.mjs`; the status report is where people (or the delivery lead) add judgement.

## Publishing it
The site is a folder of static files, so any static host works. Keep it private unless the client audience is all it holds.
- **Locally:** open the file, or `npx serve .delivery/portal/site`.
- **GitHub Pages:** for a private repository it needs a paid plan, and a Pages site is public unless the repository is in an Enterprise Cloud organisation that limits it to members. Do not publish the internal audience to a public site.
- **A private bucket behind sign-in** (for example S3 with CloudFront and an identity check) for the internal site.
- **CI artifact:** copy `docs/_templates/delivery-portal.workflow.yml` to `.github/workflows/`. It builds both audiences on every push to `main`, on weekday mornings and on demand, and keeps them as an artifact for 14 days; only people with repository access can download it. Add a `PORTAL_TOKEN` secret that can read the project for the board's own status values.

## Limits
- Numbers are as good as the tracker: an item closed without moving on the board, or a commit without `Refs #n`, is counted as what the tracker says.
- The forecast assumes the backlog does not grow and items are of similar size. It needs three weeks of closed work.
- Lead time needs the deployed commit in the local clone; time to restore needs a failed deploy followed by a successful one.
- The lifecycle page shows evidence, not decisions: a gate is decided by its owner, and the record of that is the issue, ADR or release.
