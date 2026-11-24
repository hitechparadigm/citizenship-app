# Documentation

Start with [`/AGENTS.md`](../AGENTS.md) (rules and commands), then:

| Doc | What's in it |
|---|---|
| [architecture.md](architecture.md) | System context, AWS deployment, URL routing, purchase, trial and content flows, share loop (Mermaid diagrams) |
| [data-model.md](data-model.md) | Every DynamoDB key pattern, what writes it, retention |
| [api.md](api.md) | Every API route, auth level and payload |
| [operations.md](operations.md) | Deploy, smoke checks, admin tasks, secrets, DNS/email, costs, incidents, pending setup |
| [security.md](security.md) | Public privacy claims → what makes them true; security controls |
| [decisions/](decisions/README.md) | Architecture decision records (ADRs) |
| [roadmap.md](roadmap.md) | Launch checklist, next and later |

Kiro specs (requirements in EARS notation, design, tasks) for each shipped feature are in [`/.kiro/specs/`](../.kiro/specs/);
steering context in [`/.kiro/steering/`](../.kiro/steering/).

## Keeping docs true
- Change a route, record type or claim → update `api.md`, `data-model.md` or `security.md` in the same commit.
- Start new work with a spec folder `.kiro/specs/<feature>/` (requirements → design → tasks).
- Mark tasks done in the spec's `tasks.md` when they ship.
