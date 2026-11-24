# ADR 0002: Our own discount codes instead of Stripe promotion codes

Status: accepted (2026)

## Context
We sell on the web through Stripe and PayPal, and want gift/partner codes that unlock Premium without a payment page.

## Decision
- Codes and sales live in `CONFIG/pricing`, edited in Admin → Pricing; `computeOffer` decides the price (bigger of sale and code wins).
- The server sends the final amount to Stripe/PayPal. 100% codes grant Premium directly.
- One code can be advertised as the quiz launch offer (`quizCode`); it is shown only while valid.

## Consequences
- Same codes for card and PayPal; usage counted in one place; promotions change without deploys.
- Usage counts are read-modify-write (can over-count by one under concurrency) — see roadmap.
