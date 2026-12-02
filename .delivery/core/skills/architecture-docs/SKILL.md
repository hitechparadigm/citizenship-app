---
name: architecture-docs
description: Write or update the architecture, a decision record (ADR), the threat model or the runbook so they match the code and infrastructure. Use after a design change, a new component, a new alarm, or before gate G2.
---
# Architecture, security and operations documents
1. **Pick the document** and open its template in `docs/_templates/` (architecture, adr, threat-model, runbook). If the project already has the document under another name, update that file and keep its structure; add only the missing sections.
2. **Collect the facts from the repository**, not from memory: list the resources in the infrastructure code, the routes in the backend, the alarms and dashboards, the CI workflows, the environments. Note the file path of each.
3. **Write**:
   - Architecture: context diagram (who uses it, what it talks to), container diagram, the main flows as sequence diagrams, quality attributes with a measurable target each (for example "p95 API latency under 500 ms"), constraints and where each comes from.
   - ADR: one decision, options considered with their trade-offs, the decision, consequences. Number it after the last one in `docs/decisions/`. Status Proposed until the owner accepts it.
   - Threat model: assets, trust boundaries, data flows; for each boundary, STRIDE threats with likelihood and impact (low, medium, high), the mitigation and the control or test that proves it.
   - Runbook: one procedure per alarm and per known failure: symptom, first checks (commands copied from the repository), mitigation, rollback, escalation.
4. **Diagrams** go in fenced `mermaid` blocks.
5. **Check**: every name in the document exists in the repository; no secrets, no personal data, no exploit details for unfixed problems. Run `node scripts/delivery-portal.mjs build` and open the page.
6. **File what you found**: each gap (missing mitigation, missing alarm, document that disagrees with the code) becomes an issue with the evidence and `area:security` or `area:ops`. A risk the owner must accept gets `needs-decision`.
7. **Hand off**: comment on the related issue with the files you changed; the builder or the owner commits them with `Refs #n`.
