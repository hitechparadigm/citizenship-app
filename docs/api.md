# API reference

Base URL: `https://api.truenorthpass.ca`. JSON in and out. Router: `backend/src/index.ts`.
Every route must also be declared in `infra/lib/stack.ts` (`api.addRoutes`), or API Gateway returns 404.

**Auth levels**
- *public*: no token.
- *user*: `Authorization: Bearer <Cognito ID token>` from the app pool (JWT authorizer). The app also sends
  `x-device-id` and `x-device-name` for the 3-device limit.
- *admin*: ID token from the **admin pool** (TOTP required) **and** membership of the `admin` group (`requireAdmin`).

Throttling: 50 requests/s per route, burst 100. Errors: `{ "error": "message" }` with the HTTP status.

## Public

| Method | Path | Purpose |
|---|---|---|
| GET | `/pricing` | Current offer: `currency, basePrice, price, percentOff, source, code, codeStatus, sale, description, freeStories, freeMistakes, trialDays, quizOffer, methods{card,paypal}`. `?code=X` checks a discount code. Cached 60 s unless a code is given |
| GET | `/content/free` | Free bundle (fallback; normally served as `/free.json` from CloudFront) |
| POST | `/pay/stripe/webhook` | Stripe events (signature verified). Grants Premium on `checkout.session.completed` + paid; ends it on `charge.refunded` (full refunds only) and `charge.dispute.created`, matched to the exact payment |
| POST | `/pay/paypal/webhook` | PayPal refund/reversal events (signature re-checked with PayPal). Ends Premium on a capture refunded in full (`PAYMENT.CAPTURE.REFUNDED`) or reversed (`PAYMENT.CAPTURE.REVERSED`), matched to the exact capture |
| POST | `/pay/revenuecat/webhook` | Apple/Google purchases via RevenueCat (shared secret, constant-time compare) |

## User

| Method | Path | Purpose |
|---|---|---|
| GET | `/me` | Profile + entitlement: `sub, email, admin, premium` (usable on this device)`, entitled, premiumUntil, trial, trialDays` (trial still available)`, deviceLimit, devices[]`. First call creates the profile; `?src=` records the channel once |
| DELETE | `/me` | Delete the account and all per-user data |
| DELETE | `/me/devices/{id}` | Remove one device from Premium |
| POST | `/me/trial` | Start the free trial (404 if off, 409 if already used) → returns `/me` |
| GET / PUT | `/me/progress` | Premium progress document (≤ 300 KB) |
| GET | `/content/full` | Premium: `{url}` signed for 10 minutes to `full.json` |
| GET / POST | `/coach` | AI coach status / ask (`{messages, questionId?, lang}`) — 3 total free, 50/day Premium. `lang` is the app language; the reply is French when `lang` is `fr` or the question is French. Error messages are in the same language |
| POST | `/pay/stripe/checkout` | `{lang, code?}` → `{url}` to Stripe Checkout, or `{granted:true}` for a 100% code. A 100% code is checked against the stored pricing (not the 30-second cache), so a limit lowered or a code switched off applies at once. 409 if Premium not near its end, the code is used up or no longer valid |
| POST | `/pay/paypal/order` | `{lang, code?}` → PayPal order id |
| POST | `/pay/paypal/capture` | `{orderId}` → captures and grants (amount re-checked) |

## Admin (`/admin/*`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/stats` | Dashboard counts, coach usage |
| POST | `/admin/publish` | Write `free.json` + `full.json` |
| POST | `/admin/import` | Bulk import a seed bundle (overwrites by id). Every collection must be a list of objects with valid ids, at most 5000 items each; nothing is written if any item is invalid |
| GET | `/admin/users`, `/admin/users/{sub}` | Users, user detail |
| PUT | `/admin/users/{sub}/premium` | Grant / revoke Premium. `{premium}` must be a boolean and the user must exist (404 otherwise); `{sub}` must be a Cognito user id (400 otherwise) |
| DELETE | `/admin/users/{sub}/devices` | Reset a user's devices (and clear the flag) |
| GET | `/admin/purchases` | Purchase ledger |
| GET | `/admin/flags` | Possible account sharing |
| GET | `/admin/channels` | Per-channel signups, trials, purchases, revenue, free-code grants |
| GET / PUT | `/admin/pricing` | Price, sale, coupons, free-tier limits, trialDays, quizCode. Only known fields are stored; `currency`, dates, `maxUses` and code uniqueness are validated; `uses` in the request is ignored (counts come from `COUPONUSE`) |
| POST | `/admin/ai/write` | AI drafting helper for banners and content |
| GET / PUT | `/admin/officials` | Who's who |
| GET / PUT | `/admin/c/{kind}` | List / upsert content (`questions`, `lessons`, `chapters`, `glossary`, `freetests`) |
| DELETE | `/admin/c/{kind}/{id}` | Delete a content item |
