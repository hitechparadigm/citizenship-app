# Data model (DynamoDB single table)

One table, string keys `pk` (partition) and `sk` (sort), on-demand capacity, point-in-time recovery on.
Helpers: `backend/src/lib/db.ts` (`get`, `put`, `del`, `queryAll`, `batchPut`, `deletePartition`).

```mermaid
erDiagram
  USER ||--o| PROFILE : "USER#sub / PROFILE"
  USER ||--o| ENTITLEMENT : "USER#sub / ENT#premium"
  USER ||--o| PROGRESS : "USER#sub / PROGRESS"
  USER ||--o{ DEVICE : "USER#sub / DEVICE#id"
  USER ||--o| DEVICECOUNT : "USER#sub / DEVICECOUNT"
  USER ||--o| DEVICEMETA : "USER#sub / DEVICEMETA"
  USER ||--o| TRIAL : "USER#sub / TRIAL"
  USER ||--o{ PURCHASE : "USER#sub / PURCHASE#iso#ref"
  USER ||--o{ COACH_USAGE : "USER#sub / COACH, COACH#day"
  PURCHASE }o--|| PURCHASES_LEDGER : "copied to PURCHASES"
  PURCHASE ||--|| PAYREF : "idempotency"
  USER }o--|| USERS_INDEX : "USERS / sub"
  STATS }o--o{ USER : "counted per channel"
```

## User records (`pk = USER#<cognito sub>`)

| sk | Written by | Fields | Notes |
|---|---|---|---|
| `PROFILE` | `GET /me` (first call) | email, createdAt, src | `src` = first channel (`?src=`), set once |
| `ENT#premium` | `grantPremium`, `startTrial`, admin | active, source (`stripe`/`paypal`/`apple`/`google`/`admin`/`trial`), ref, grantedAt, expiresAt | The only Premium switch. Paid grants extend from the current end; a purchase during a trial starts now |
| `PROGRESS` | `PUT /me/progress` | data (whole progress doc), updatedAt | Premium only; ≤ 300 KB; last write wins |
| `DEVICE#<device id>` | `checkDevice`, `removeDevice` | id, name, first, last | One item per device, so registering one is a single atomic conditional write (`putIfAbsent`) — no read-modify-write of a list, which used to let parallel first sign-ins exceed the limit (#28). Max 3 active; unused 30 days drop off (reclaimed lazily when a new device needs the slot) |
| `DEVICECOUNT` | `checkDevice`, `removeDevice` | n | How many of the 3 slots are taken; claimed and released with the same atomic `reserve`/`release` the coach quota uses (`lib/db.ts`) |
| `DEVICEMETA` | `checkDevice`, `removeDevice` | added[], removals[] (timestamps, last 30 days) | Feeds the sharing-flag heuristic only; not involved in the device limit itself |
| `TRIAL` | `startTrial` | at, expiresAt, days | One per account |
| `PURCHASE#<iso>#<ref>` | `grantPremium` | sub, source, ref, at, expiresAt, amount, currency, email | Per-user purchase history |
| `COACH`, `COACH#<YYYY-MM-DD>` | coach route | n | Free total / trial and Premium daily counters; one atomic conditional write per question (`lib/quota.ts`) |

Deleting an account (`DELETE /me`) removes the whole `USER#<sub>` partition, the `USERS` and `FLAGS` entries, and the
Cognito user. Purchase ledger entries are kept 7 years (tax). The `TRIALEMAIL` hash is kept so the trial can't be reused.

## Shared partitions

| pk | sk | Purpose |
|---|---|---|
| `USERS` | `<sub>` | Admin user list (email, createdAt, src) |
| `PURCHASES` | `<iso>#<ref>` | Admin purchase ledger |
| `PAYREF` | `<source>#<ref>` | Idempotency: one grant per payment (webhook retries, page refreshes) |
| `PPORDER` | `<paypal order id>` | Expected amount/currency/code for PayPal capture checks; expires by `ttl` after 3 days |
| `DELETED` | `<sub>` | Marker written by `DELETE /me`; refuses the old token for a while; expires by `ttl` |
| `STATS` | `COACHCAP#<YYYY-MM-DD>` | Global daily count of coach questions, checked against `coachDailyMax` |
| `TRIALS` | `<iso>#<sub>` | Trial ledger (sub, at, expiresAt, days, src) |
| `TRIALEMAIL` | `sha256(lowercased email)` | Blocks a second trial with the same email |
| `FLAGS` | `<sub>` | Possible account sharing (≥ 8 new devices or ≥ 6 removals in 30 days) |
| `STATS` | `src#<channel>` | Counters per channel: signups, trials, purchases, revenueCents, codes (atomic `ADD`) |
| `ADMINLOG` | `<iso>#<uuid>` | Audit trail (#78): `by` (the admin's Cognito sub), `action` (`remove`, `setPremium`, `saveOfficials`, `importOfficials`), plus action-specific fields (`kind`/`id` for a delete, `sub`/`premium` for a grant or revoke). Written for admin writes that leave no other trace; never read by the app, never logged to CloudWatch |
| `STATS` | `COACH#<YYYY-MM-DD>` | AI coach usage per day: questions, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, mode_excerpts, mode_whole, lesson_<id>, flag_*, model_*, prompt_v*, reply_*, free, premium. Counters only; no question or answer text |
| `CONFIG` | `pricing` | Base price, currency, sale, coupons[] (code, percentOff, expiresAt, maxUses, active, note), freeStories, freeMistakes, trialDays, quizCode. Written only by `savePricing`, which stores known fields and sets the key last |
| `COUPONUSE` | `<CODE>` | `n`: how many times a code was redeemed. Changed only by atomic updates (`redeemCoupon`); a code that grants Premium without payment takes its use with a conditional write up to `maxUses`, a paid use is counted after the payment. `getPricing` merges it into each coupon's `uses` |
| `CONFIG` | `officials` | Who's who (office-holders), dated |

## Content partitions (edited in Admin, published to S3)

| pk | sk | Item |
|---|---|---|
| `Q` | question id | prompt{en,fr}, options[{en,fr}], correct, explanation, story, chapter, province, status (`published`/`draft`) |
| `LESSON` | lesson id | chapter, order, title, body (Markdown), free, status |
| `CHAPTER` | chapter id | order, title, icon |
| `GLOSSARY` | term id | term, definition (en/fr) |
| `FREETEST` | `free-1..3` | title, questionIds[20] |

`POST /admin/publish` writes `free.json` (free tests' questions, chapters, free lessons + previews of locked ones,
5 glossary terms, officials, counts) and `full.json` (everything) to the content bucket.

Content items also carry `updatedBy` (the saving admin's Cognito sub, from `requireAdmin`, #78). `CONFIG`/`officials`
does not: `saveOfficials` and the officials branch of `importBundle` write an `ADMINLOG` row instead (same pattern as
`remove`/`setPremium`), since they overwrite the one record and would otherwise leave no trace. `POST /admin/publish`
strips `updatedBy` before writing `free.json`/`full.json`: it is for the admin panel only, never for app users.

The table's TTL attribute is `ttl` (epoch seconds). Use it for any record that should disappear by itself.
## Conventions for new record types
- Prefer a new `sk` under `USER#<sub>` for per-user data so account deletion removes it automatically.
- Use a shared partition only for admin listings or cross-user lookups, and document retention.
- Store ISO 8601 UTC timestamps. Store money as strings in dollars (`"10.49"`) on purchases and as integer cents in counters.
