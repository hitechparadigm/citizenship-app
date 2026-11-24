# ADR 0006: A separate Cognito pool for admins with required TOTP

Status: accepted (2026)

## Context
The admin panel can grant Premium, change prices and publish content. A stolen user password must never reach it.

## Decision
- Admins sign in to their own pool (no self sign-up, 12+ character passwords, TOTP required, 12-hour sessions).
- `/admin/*` routes use the admin pool's authorizer and also check the exact `admin` group.

## Consequences
- Strong protection for the riskiest actions; admins need an authenticator app.
- Admins are invited with `scripts/make-admin.mjs`.
