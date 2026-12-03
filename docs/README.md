# Documentation

Start with [`/AGENTS.md`](../AGENTS.md) (rules and commands), then:

| Doc | What's in it |
|---|---|
| [architecture.md](architecture.md) | System context, AWS deployment, URL routing, purchase, trial and content flows, share loop (Mermaid diagrams) |
| [data-model.md](data-model.md) | Every DynamoDB key pattern, what writes it, retention |
| [api.md](api.md) | Every API route, auth level and payload |
| [operations.md](operations.md) | Deploys, smoke checks, admin tasks, secrets, DNS/email, alarms, costs, log and storage limits, incidents |
| [environments.md](environments.md) | Dev and prod accounts, domains, safety rails, setting up an environment |
| [ci-cd.md](ci-cd.md) | GitHub Actions workflows, OIDC roles, push guard, how to release to prod |
| [security.md](security.md) | Public privacy claims → what makes them true; security controls; automated security checks |
| [threat-model.md](threat-model.md) | Assets, trust boundaries, STRIDE threats with their controls, accepted risks |
| [decisions/](decisions/README.md) | Architecture decision records (ADRs) |
| [launch-checklist.md](launch-checklist.md) | What only the owner can do before and after the first production release |
| [agents.md](agents.md) | The seven roles (analyst, architect, builder, tester, reviewer, security reviewer, delivery lead), what each may do, how work moves between them |
| [tools.md](tools.md) | Using the delivery setup with Kiro, Claude Code or another tool: what is rendered, what is enforced |
| [writing-issues.md](writing-issues.md) | The standard for epics, stories, tasks and bugs: outcome titles, acceptance criteria, who verifies, Definition of Done |
| [end-to-end.md](end-to-end.md) | How work goes from the customer's documents to production: who does each step (agent or owner), what it leaves, which gate it passes, where to see it |
| [delivery.md](delivery.md) | How work is tracked and verified: the project board, issue rules, tester agents, status updates |
| [autonomy.md](autonomy.md) | How much people decide: assisted, gated (this project), autonomous; what never changes |
| [team.md](team.md) | People and agents on one board: one holder per item, hand-offs with `Next:` lines, onboarding |
| [runner.md](runner.md) | Delivering board items with no person in the session |
| [portal.md](portal.md) | The delivery portal: a static site with requirements, architecture, security, operations, status and insights, rebuilt when an agent stops |
| [status/](status/README.md) | Dated status reports (the newest is on the portal's overview) |
| [roadmap.md](roadmap.md) | Launch checklist, next and later |

Kiro specs (requirements in EARS notation, design, tasks) for each shipped feature are in [`/.kiro/specs/`](../.kiro/specs/);
steering context in [`/.kiro/steering/`](../.kiro/steering/).

## Keeping docs true
`node scripts/check-docs.mjs` enforces this in CI and before every push to `main` (pre-push hook):
- relative links, repo paths in backticks and `npm run` scripts must exist; this index must list every doc;
- a push that changes infrastructure, workflows, scripts, routes or app config must also change a Markdown file.
  If nothing a reader relies on changed, write `Docs: none` and the reason in a commit message.

Which doc to update:
- Route → `api.md` · DynamoDB record → `data-model.md` · public claim or security control → `security.md`
- AWS resource, alarm, limit → `operations.md` (and `architecture.md` if the picture changes) · account or environment → `environments.md`
- Workflow, hook, script → `ci-cd.md` and `.kiro/steering/structure.md` · decision → a new ADR · finished item → `roadmap.md` / spec `tasks.md`
- Start new work with a spec folder `.kiro/specs/<feature>/` (requirements → design → tasks).
- Mark tasks done in the spec's `tasks.md` when they ship.
