# ADR 0003: Premium is a one-time 12-month pass on up to 3 devices

Status: accepted (2026)

## Context
People need the app until they pass (weeks to months). Lifetime access invites credential sharing; subscriptions feel wrong for a one-off goal.

## Decision
- One payment = 365 days. Renewal opens 30 days before the end and adds to the end date. Buying during a free trial starts the 12 months that day.
- Premium works on 3 devices at once; devices unused for 30 days drop off; heavy churn raises an admin flag.
- A 7-day free trial (configurable) for new accounts, once per account and per email.

## Consequences
- Clear, fair pricing; sharing is limited without being hostile.
- Needs device ids from the app (`x-device-id`) and a Manage devices screen.
