# Operations runbook

Two AWS accounts, region `ca-central-1`: `citizenship-dev` and `citizenship-prod` (profiles of the same names, one IAM Identity
Center sign-in). See `docs/environments.md`. Deploy outputs are written to `cdk-outputs.<env>.json` (not committed).

## Everyday deploys

Deploys go through GitHub Actions ([`docs/ci-cd.md`](ci-cd.md)):

1. Push to `main`. The pre-push hook runs the tests and waits until the previous run is live on dev.
2. The **Deploy** run checks everything, deploys dev, publishes the repo's content to dev and runs the smoke test.
   Watch it: `gh run watch` or `sh scripts/deploy-status.sh dev`.
3. Read the production change set on that run's summary page, then Actions → **Deploy prod** → type `deploy`.

Local deploys (`npm run deploy:<env>`) are for setting up an environment or an emergency; they refuse to start while
that environment is mid-deploy.

**Checking content against the official guide:** `sh content/fetch-guide.sh`, then `node content/verify-against-guide.mjs --list`
(see `.kiro/steering/content.md`).

**After a content change:** dev gets `content/dist/seed.json` on every deploy. Production:
`node scripts/publish-content.mjs --env prod`, or Admin → **Publish content** after editing in Admin.
Admin edits are overwritten by the next `publish-content` run for the lessons and questions in the file (Who's who is kept).

## Smoke checks after a deploy

`sh scripts/smoke.sh https://truenorthpass.ca https://api.truenorthpass.ca` (dev: `https://dev.truenorthpass.ca`,
`https://api.dev.truenorthpass.ca`) checks the website, French website, `free.json`, pricing, that `/me` needs sign-in
and that an unsigned Stripe webhook is rejected. The deploy workflows run it automatically.

## Admin tasks (admin.truenorthpass.ca, TOTP required)

| Task | Where |
|---|---|
| Add an admin | `node scripts/make-admin.mjs you@example.com --env prod` (emails a temporary password) |
| Price, sale banner, discount codes | Pricing |
| Free trial length, quiz launch offer code | Pricing → Promotion |
| Channel results, make a `?src=` link | Channels |
| Give or remove Premium, reset devices | Users → open a user |
| Possible account sharing | Dashboard (flags) |
| Edit questions/lessons, then publish | Questions / Lessons → Publish content |
| Who's who after an election or appointment | Who's who → Publish content |

## Secrets (AWS Secrets Manager)

- `PaymentSecrets` (JSON): `STRIPE_SECRET_KEY` (restricted key for live), `STRIPE_WEBHOOK_SECRET`, `PAYPAL_CLIENT_ID`,
  `PAYPAL_SECRET`, `PAYPAL_ENV`, `REVENUECAT_WEBHOOK_AUTH`. Placeholder values hide that payment button in the app.
- `citizenship/social` (JSON): Google and Facebook OAuth client ids/secrets (sign-in providers are only created when present).
- Set or rotate a key without it appearing anywhere: `sh scripts/set-secret.sh ANTHROPIC_API_KEY dev` (then `prod`). It
  asks for the value with no echo, checks the key's prefix and merges it into the secret. Never paste keys into chat,
  commit messages or files.
- The Lambda caches secrets for 5 minutes; after rotating a key, wait 5 minutes or redeploy.
- Write the secret with `scripts/set-secret.sh`, not a raw PowerShell `aws secretsmanager put-secret-value`: a file
  built with `Set-Content -Encoding utf8` (or any default-UTF8 PowerShell redirect) adds a byte-order mark, and a
  BOM in front of the JSON makes `JSON.parse` throw on every read — every key then silently reads as missing,
  because `anthropicKey()`'s catch treats any read failure as "no key" and falls back to Bedrock (issue #83: a dev
  secret edited from PowerShell carried one, logged as `SyntaxError: Unexpected token 'ï'...`; the SDK hands the BOM
  back already mis-decoded as three Latin-1 characters, "ï»¿", not one U+FEFF code point). `lib/secrets.ts` now
  strips either form before parsing, and the catch in `lib/llm.ts` now logs the exception instead of swallowing it.

## Email and DNS

- Outgoing email (Cognito codes): Cognito's built-in sender today (about 50 a day). SES DKIM CNAMEs are published from
  `cdk.json` → `environments.prod.sesDkimTokens`; connecting Cognito to SES and SES production access are pending.
- Incoming mail for `@truenorthpass.ca`: MX → ImprovMX (free forwarding to Gmail). SPF includes ImprovMX and SES; DMARC `p=none`.

## Monitoring and costs

- Logs: CloudWatch log groups `ApiLogs`, `ApiAccessLogs` (one line per request, no IP or body) and `PreSignUpLogs`, all
  1-month retention. Coach model errors are logged as `anthropic <status>` or `bedrock`.
- Alarms (SNS topic `Alerts` → the environment's `alertEmail`; confirm the subscription email once per environment). Check that alarms really reach the topic after any change to it (the topic is KMS-encrypted and has its own access policy, and a missing grant fails silently): `aws cloudwatch set-alarm-state --alarm-name tnp-<env>-ApiThrottles --state-value ALARM --state-reason test`, then `aws cloudwatch describe-alarm-history --alarm-name tnp-<env>-ApiThrottles --history-item-type Action --max-items 1` must say "Successfully executed action". It sends one alarm and one OK email.):
  `ApiServerErrors` (5+ 5xx in 5 min), `ApiFunctionErrors` (3+ crashes/timeouts in 5 min), `ApiThrottles`,
  `SignUpErrors`, `ApiLogVolume` and `AccessLogVolume` (100 MB/day), `CoachCapReached` (the global daily coach cap was
  hit: an attack, a campaign, or the cap is too low; change `coachDailyMax` in `infra/cdk.json`), and
  `WebhookBadSignature` (5+ failed signature checks across the Stripe, PayPal or RevenueCat webhooks in 5 min: check
  `ApiLogs` for which provider; could be a forged call or a secret rotated out of sync).
- Coach log lines to search for in `ApiLogs`: `COACH_CAP_REACHED` (the global cap refused a question; the alarm counts it), `anthropic <status>` (the model API failed), `anthropic empty reply <model> <stop_reason>` (the model returned no text; the route retries once, then returns 502 and gives the question back). Haiku's thinking is switched off in `anthropicBody` because it once used the whole output budget on reasoning (`stop_reason max_tokens`); a new `coachModel` needs a check that it accepts the request before it is used.
- `WEBHOOK_BAD_SIG <provider>` in `ApiLogs` (`backend/src/routes/payments.ts`): a Stripe, PayPal or RevenueCat webhook
  failed its signature or shared-secret check; the `WebhookBadSignature` alarm counts these lines. The line never
  carries the signature, payload or headers from the request.
- GuardDuty and Access Analyzer findings of medium severity or higher arrive in the same topic (EventBridge rules).
- CloudTrail: one multi-region trail per account (`CitizenshipBaseline`), kept 1 year in S3. Use it for "who changed what".
- AI coach quality: `node scripts/coach-eval.mjs --env dev` (39 fixed cases; run it before and after changing the prompt
  `PROMPT_VERSION`, the model (`coachModel` in `infra/cdk.json`) or the lessons). `STATS / COACH#<date>` also has `lesson_<id>`
  (what learners ask about), `flag_offtopic` / `flag_leak` / `flag_link`, `model_*` and `prompt_v*`.
- AI coach cost: read `STATS / COACH#<date>` (questions, input/output/cache tokens, `mode_excerpts` vs `mode_whole`). A
  high `mode_whole` share means many questions aren't matching the lessons: check `backend/test/retrieval.test.ts`.
- Security services per account (`CitizenshipBaseline`): IAM Access Analyzer and GuardDuty (findings in their consoles).
- Budget: AWS Budgets alert per environment (`budgetUsd` in `infra/cdk.json`: prod $20, dev $10).
- Expected baseline: about $1–3/month plus the domain renewal (yearly). Costs grow with traffic and AI coach use.
- Lambda concurrency: both accounts have a limit of 10 concurrent executions (new-account default). The CLI refuses to
  request more than the default; open a support case in the console (Service Quotas → Lambda → Concurrent executions → ask for 100+)
  before any campaign.
- Coach cost per question (Haiku 5.5, measured): about $0.0008 with retrieved lessons (5–6k input tokens, not cached), $0.0035–0.004 when the whole guide is sent (cached after the first question: about $0.0005 on a hit).
  Worst case at the cap: `coachDailyMax` × that. Set a spend limit in the Anthropic console.

## Known issues / pending setup

| Item | Status | Action |
|---|---|---|
| AI coach hidden or "unavailable" | No `ANTHROPIC_API_KEY` in the PaymentSecrets secret (and no `bedrockModel`), or the key is wrong/out of credit | Add or fix the key in Secrets Manager → PaymentSecrets (takes effect within 5 minutes). CloudWatch logs show `anthropic <status>` |
| Google / Facebook sign-in | Not configured | Create the OAuth apps, fill `citizenship/social`, deploy |
| Legal pages | Skipped until `landing/legal.config.json` has operator, contact email, province | Fill in, rebuild, deploy |
| Stripe live payments | Test mode | Activate the Stripe account, put the restricted live key in `PaymentSecrets` |
| SES | Sandbox | Request production access |

## Incident checklist

1. Payments not turning on Premium → CloudWatch `ApiLogs` for the webhook; check `PAYREF` and the user's `ENT#premium`;
   in Stripe, resend the event. Grant manually from Admin → Users if needed.
2. Site down or stale → CloudFront distribution status; `https://truenorthpass.ca/version.json` shows the deployed
   commit; re-run Actions → Deploy prod; check the CloudFront Function.
3. 404 on a new API route → it's missing from `api.addRoutes` in `infra/lib/stack.ts`.
4. Users stuck on the device limit → Admin → Users → Reset devices.

## Log and storage growth

Nothing the app stores may grow without a limit.

| Store | Limit | Enforced by |
|---|---|---|
| API, access and sign-up logs | 30 days | `infra/lib/stack.ts` |
| Logs of CDK's helper functions | 30 days | `infra/lib/log-retention.ts` (aspect), plus `scripts/log-retention-sweep.sh` after every deploy for groups CDK creates outside our code |
| Old versions of `free.json` / `full.json` | 10 newest, 90 days | Content bucket lifecycle rule |
| Unfinished uploads (all buckets) | 7 days | Lifecycle rules |
| CDK asset buckets | Old versions expire | CDK bootstrap lifecycle |
| Payment orders, deleted-account markers | 3 days / marker period | DynamoDB TTL on the `ttl` attribute |
| CloudTrail bucket | 1 year | Bucket lifecycle rule |

Alarms `ApiLogVolume` and `AccessLogVolume` email the alert address if either log passes 100 MB in a day (normal:
a few MB). The monthly AWS budget alert is the backstop. Check usage: CloudWatch → Log groups → *Stored bytes*.
