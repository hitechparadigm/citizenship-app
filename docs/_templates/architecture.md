# Architecture
<!-- Template from the delivery kit. Owner: the architect role. Every component named here must exist in the repository: cite the path. -->

## Context
Who uses the system and which outside systems it talks to.

```mermaid
flowchart LR
  user([User]) --> app[The system]
  app --> ext[(External service)]
```

## Containers
| Container | Technology | Responsibility | Code |
|---|---|---|---|
| | | | `path/` |

```mermaid
flowchart LR
  client[Web or mobile client] --> api[API] --> db[(Database)]
```

## Main flows
One sequence diagram per flow that matters (sign-in, purchase, the core job).

```mermaid
sequenceDiagram
  actor U as User
  U->>API: request
  API-->>U: response
```

## Quality attributes
| Attribute | Target | How it is measured |
|---|---|---|
| Availability | | |
| Latency | p95 under … ms | |
| Cost | under … a month | |
| Security | | see docs/threat-model.md |

## Constraints
| Constraint | Source |
|---|---|
| | brief, ADR, regulation |

## Decisions
See `docs/decisions/`. Choices that are costly to reverse have an ADR.
