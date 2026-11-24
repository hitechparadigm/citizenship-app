# Design: Premium access, pricing and payments

## Overview
All Premium decisions run in the API Lambda. The app reads `GET /pricing` (offer) and `GET /me` (entitlement, trial,
devices) and renders; it never decides price or access.

## Components
| Module | Responsibility |
|---|---|
| `backend/src/lib/pricing.ts` | `getPricing` (cached 30 s), `savePricing` (validation), `computeOffer`, `quizOffer`, `recordCouponUse` |
| `backend/src/lib/entitlements.ts` | `getEntitlement`, `isPremium`, `blocksPurchase`, `grantPremium`, `revokePremium`, `trialUsed`, `startTrial` |
| `backend/src/lib/devices.ts` | `checkDevice`, `premiumHere`, `removeDevice`, `resetDevices`, sharing flags |
| `backend/src/routes/payments.ts` | Stripe checkout + webhook, PayPal order + capture, RevenueCat webhook, `/pricing` |
| `backend/src/routes/me.ts` | `/me`, `/me/trial`, device removal, progress, account deletion |
| `app/app/premium.tsx` | Offer display, code entry (auto-applies `?code=`), trial button, checkout buttons |
| `admin/index.html` → Pricing | Base price, sale banner, coupons, free-tier limits, Promotion (trialDays, quizCode) |

## Purchase sequence
See `docs/architecture.md` §4. Key points: amount from `computeOffer`; Stripe metadata carries `sub` and `code`;
the webhook verifies `stripe-signature` (HMAC-SHA256 over `t.payload`, 5-minute tolerance, constant-time compare);
`grantPremium` checks `PAYREF` first, then writes `ENT#premium`, `PURCHASE#…`, `PURCHASES`, `PAYREF`, and bumps channel stats.

## Entitlement rules
```
paidEnd   = current.active && !current.trial && current.expiresAt > now ? current.expiresAt : now
newEnd    = paidEnd + 365 days
blocks    = active && !trial && (expiresAt - now > 30 days)
trialUsed = USER#sub/TRIAL exists || USER#sub/ENT#premium exists || TRIALEMAIL/sha256(email) exists
```

## Device check (per request with `x-device-id`)
Load `DEVICES`, drop entries older than 30 days, add the current device if there is room (≤ 3), otherwise return
`deviceLimit: true`. Track `added[]`/`removals[]` timestamps; write a `FLAGS` item past the thresholds.

## Error handling
`HttpError` statuses: 401 (no/invalid token or webhook secret), 402 (Premium required), 404 (trial off), 409 (already
Premium / trial used), 400 (bad pricing input). Unknown errors → 500 and a log line.

## Testing strategy
Pure logic (`computeOffer`, `savePricing` validation, `grantPremium`/`startTrial` date rules) is testable by compiling
the module and stubbing `db.ts` (see the commit "Promotion: quiz launch offer…" for the approach). End-to-end: Stripe
test mode with card 4242 4242 4242 4242.
