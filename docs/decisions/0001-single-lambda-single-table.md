# ADR 0001: One Lambda and one DynamoDB table

Status: accepted (2026)

## Context
Traffic is low and spiky, access patterns are simple (by user, by key, small admin listings), and the team is one person plus AI agents.

## Decision
- One Node Lambda behind an HTTP API with a hand-written router (`backend/src/index.ts`).
- One DynamoDB table with `pk`/`sk` string keys (documented in `docs/data-model.md`), on-demand billing.

## Consequences
- Few moving parts, near-zero idle cost, one place to read the API.
- Every route must be added in two places (router + `infra/lib/stack.ts`); forgetting the second gives a 404.
- Admin listings use shared partitions (`USERS`, `PURCHASES`); fine at this scale, revisit past ~100k users.
