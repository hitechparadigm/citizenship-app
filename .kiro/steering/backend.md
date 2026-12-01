---
inclusion: fileMatch
fileMatchPattern: ["backend/**", "infra/**", "scripts/**"]
---

# Backend and infrastructure rules

- **Adding a route:** handler in `backend/src/routes/`, entry in `backend/src/index.ts` (`[method, regex, handler, adminOnly]`),
  and `api.addRoutes(...)` in `infra/lib/stack.ts` with the right authorizer. Admin routes go under `/admin/` (admin
  pool authorizer + `requireAdmin` exact group check).
- **Errors:** throw `HttpError(status, message)`; unknown errors become 500 and are logged. Never leak stack traces or secrets.
- **DynamoDB:** single table, `pk`/`sk` strings. Use helpers in `backend/src/lib/db.ts`. Document new key patterns in
  `docs/data-model.md`. Counters use `UpdateCommand ADD` (see `lib/attribution.ts`).
- **Money and entitlements:** only `grantPremium` / `startTrial` / `revokePremium` change Premium. Grants are idempotent
  per payment reference (`PAYREF`). Prices come from `computeOffer` — never trust a price from the client.
- **Webhooks:** verify every signature (Stripe HMAC with 5-minute tolerance; RevenueCat shared secret compared in
  constant time; PayPal capture re-checked against the stored order amount).
- **Secrets:** read through `lib/secrets.ts` (Secrets Manager, cached). Never log them.
- **Limits:** API stage throttling is 50 req/s per route, burst 100 (`infra/lib/stack.ts`). The coach caps each message
  at 600 characters, 6 turns of context, 3 questions total for free accounts and 50/day for Premium.
- **Nothing grows forever:** every log group has a retention (default 1 month), every versioned bucket a lifecycle
  rule. See `docs/operations.md` → Log and storage growth. Don't log request bodies, tokens or personal data.
- **Deploy:** dev first (`cd infra && npm run deploy:dev`), then prod (`npm run deploy:prod`). CDK shows the change set
  and asks for approval. Never auto-approve. Frontends: `node scripts/deploy-frontends.mjs --env dev|prod`.
  Environments and accounts: `docs/environments.md`.
