# ADR 0004: Data in Canada, no trackers, no third parties on the website

Status: accepted (2026)

## Context
Our users are future Canadians, often wary about personal data. Competitors run ads and tag managers. Trust is a real differentiator only if it's true.

## Decision
- All stateful services in `ca-central-1`.
- No analytics, ads or tracking scripts; fonts self-hosted; no CDNs. Channel attribution uses our own `?src=` counters.
- The website states these claims; `docs/security.md` maps each claim to what makes it true.

## Consequences
- We give up third-party analytics; Admin → Channels covers the essential question (what brings buyers).
- New vendors that touch user data require a privacy-policy update and a decision record.
