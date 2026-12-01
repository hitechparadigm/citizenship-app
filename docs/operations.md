# Operations runbook

Two AWS accounts, region `ca-central-1`: `citizenship-dev` and `citizenship-prod` (profiles of the same names, one IAM Identity
Center sign-in). See `docs/environments.md`. Deploy outputs are written to `cdk-outputs.<env>.json` (not committed).

## Everyday deploys

```bash
aws sso login --profile citizenship-prod          # when the session has expired
git pull

# Backend / infrastructure (only when backend/ or infra/ changed)
cd infra && npm run diff:dev && npm run deploy:dev   # dev first; CDK asks for approval — never auto-approve
cd .. && node scripts/deploy-frontends.mjs --env dev   # website + web app + admin, check https://dev.truenorthpass.ca
cd infra && npm run diff:prod                          # review the production change set
npm run deploy:prod
cd .. && node scripts/deploy-frontends.mjs --env prod
```

`deploy-frontends.mjs` builds the website (`landing/build.mjs` with the real URLs), exports the web app
(`expo export`), syncs both S3 buckets and invalidates CloudFront (`/*`). Users may need a hard refresh.

**After a content change** (content/source or Admin edits): Admin → **Publish content**.
**After changing which lessons are free** (the "free" checkbox in Admin → Lessons): Admin → Publish content.

## Smoke checks after a deploy

```bash
curl -s https://api.truenorthpass.ca/pricing | head -c 300        # trialDays, quizOffer, price
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://api.truenorthpass.ca/me/trial   # 401 = route exists
curl -s https://truenorthpass.ca/en/ | grep -c "Canadian citizenship"
curl -s -o /dev/null -w "%{http_code}\n" https://truenorthpass.ca/landing/fonts/dmsans.woff
```

## Admin tasks (admin.truenorthpass.ca, TOTP required)

| Task | Where |
|---|---|
| Add an admin | `node scripts/make-admin.mjs you@example.com --profile citizenship-prod` (emails a temporary password) |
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
- The Lambda caches secrets for 5 minutes; after rotating a key, wait 5 minutes or redeploy.

## Email and DNS

- Outgoing email (Cognito codes): Amazon SES with DKIM CNAMEs from `cdk.json` context `sesDkimTokens`. Request SES
  production access before launch.
- Incoming mail for `@truenorthpass.ca`: MX → ImprovMX (free forwarding to Gmail). SPF includes ImprovMX and SES; DMARC `p=none`.

## Monitoring and costs

- Logs: CloudWatch log groups `ApiLogs`, `PreSignUpLogs` (1-month retention). Coach model errors are logged as `anthropic <status>` or `bedrock`.
- Budget: AWS Budgets alert to the alert email at the configured monthly budget (default $20 USD).
- Expected baseline: about $1–3/month plus the domain renewal (yearly). Costs grow with traffic and AI coach use.
- Lambda concurrency: new accounts can have a low quota — check Service Quotas → Lambda → Concurrent executions.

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
2. Site down or stale → CloudFront distribution status; re-run `deploy-frontends.mjs`; check the CloudFront Function.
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

Alarms `ApiLogVolume` and `AccessLogVolume` email the alert address if either log passes 100 MB in a day (normal:
a few MB). The monthly AWS budget alert is the backstop. Check usage: CloudWatch → Log groups → *Stored bytes*.
