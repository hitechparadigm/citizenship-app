# Threat model
<!-- Template from the delivery kit. Owner: the architect role; risk acceptance: the owner. Review it when a trust boundary changes. -->

Last reviewed: YYYY-MM-DD

## Assets
| Asset | Why it matters | Where it lives |
|---|---|---|
| Customer accounts | | |
| Payment state | | |

## Trust boundaries and data flows
```mermaid
flowchart LR
  subgraph Internet
    user([User])
  end
  subgraph Cloud account
    api[API] --> db[(Data)]
  end
  user -- HTTPS --> api
```

## Threats (STRIDE)
Likelihood and impact: low, medium or high. A mitigation names the control that proves it (code path, policy, rule, test).

| Id | Boundary | STRIDE | Threat | Likelihood | Impact | Mitigation and control | Status |
|---|---|---|---|---|---|---|---|
| T-01 | user to API | Spoofing | | | | | mitigated, open (#n), accepted (ADR) |

## Accepted risks
| Id | Risk | Accepted by | Date | Review by |
|---|---|---|---|---|
