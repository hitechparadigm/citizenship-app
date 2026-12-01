# Security and privacy

This page lists the public claims the product makes, what makes each one true, and the controls behind them.
**If a change would break a claim, change the claim (website copy + privacy policy) in the same commit, or don't make the change.**

## Public claims → what makes them true

| Claim (website / privacy policy) | Backed by | Breaks if… |
|---|---|---|
| "Your data stays in Canada (Montreal)" | DynamoDB, S3 content bucket, Cognito, Lambda, Secrets Manager all in `ca-central-1` | A user-data store or processor outside Canada is added |
| "No ads, no trackers, no cookie banner" | No analytics/ad scripts in `app/`, `landing/`, `admin/`; one functional cookie (`app=1`) | Any analytics, pixel, tag manager or ad code is added |
| Website contacts no third party | Fonts self-hosted in `app/public/landing/fonts/`; no CDNs; API on our own domain | A Google Font, CDN script, embed or external image is added |
| "We never see your card number" | Stripe Checkout / PayPal hosted pages; we store amount, date, reference only | Card fields are built into our pages |
| Free trial: one per person | Hash of the lowercased email kept in `TRIALEMAIL` after account deletion (disclosed in the privacy policy) | — |
| Channel name saved at sign-up | `PROFILE.src` (disclosed in the privacy policy) | — |

Payment processors (Stripe, PayPal, Apple, Google, RevenueCat) and the AI coach's model provider (Anthropic API, or Amazon Bedrock as a fallback) are disclosed in the privacy policy and the website FAQ. The coach sends only the learner's question and our study material (no name, email or account id), and conversations are not stored.
CloudFront caches public static files at edge locations worldwide; it does not store user data.

## Controls

- **Authentication:** Cognito app pool (email + optional Google/Facebook, linked by email in `PreSignUp`); 8+ character
  passwords; email-only recovery. **Admins** use a separate pool: no self sign-up, 12+ character passwords, **TOTP required**,
  12-hour sessions, and the API also checks the exact `admin` group.
- **Authorization:** JWT authorizers on every non-public route. Premium checks are server-side (`premiumHere`), including the
  3-device limit. Full content is only reachable via 10-minute signed URLs.
- **Payments:** amounts computed on the server; Stripe webhooks verified (HMAC-SHA256, 5-minute tolerance, constant-time
  compare); RevenueCat shared secret (≥ 24 characters, constant-time compare); PayPal captures re-checked against the stored
  order; idempotent grants (`PAYREF`).
- **Abuse limits:** API throttling 50 req/s per route (burst 100); AI coach message and daily caps; account-sharing flags.
- **Webhooks:** a missing or placeholder Stripe webhook secret never verifies (tested in `backend/test/stripe-signature.test.ts`).
- **Least privilege:** the API may invoke only the configured Bedrock model; CI roles are scoped per account and GitHub
  environment (`infra/lib/ci.ts`); accepted exceptions are justified in `infra/lib/nag.ts`.
- **Transport and browser:** HTTPS only (HSTS 2 years, includeSubDomains), `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, CSP `frame-ancestors 'none'; object-src 'none'; base-uri 'self'`.
  CORS allows only our origins (plus localhost for development).
- **Secrets:** Secrets Manager only; never in the repo, logs or chat. `.env` files are git-ignored.
- **Data protection:** S3 buckets block public access and enforce SSL; DynamoDB point-in-time recovery; deletion
  protection on the prod table and user pools; every log group expires after 30 days. The API access log records route,
  status and timing only (no IP, user agent, token or body).
- **Deletion:** `DELETE /me` removes the user partition, admin index entries and the Cognito user. Purchase records stay
  7 years for tax.

## Agent rules
- Don't log tokens, emails with secrets, or webhook bodies containing personal data beyond what's needed.
- Don't weaken a control above without a decision record in `docs/decisions/`.
- Don't commit `admin/config.js`, `cdk-outputs*.json`, `.env*` or any key.

## Automated security checks

| When | Check | Blocks on |
|---|---|---|
| Every commit (`.githooks/pre-commit`) | `scripts/secret-scan.sh --staged`: Stripe, Anthropic, AWS, GitHub, Slack, RevenueCat keys, private keys, JWTs | Any match (prints file:line, never the value) |
| Agent turn end (Kiro Stop hook) | Same scan on uncommitted changes, plus type checks and tests | Any failure |
| Every push to `main` (`.githooks/pre-push`) | Unit tests, then the deploy guard | Failing tests, a deploy in progress |
| CI (`ci.yml` → Security checks) | gitleaks over the whole git history | Any finding |
| | `npm audit`: backend and infra at high, app at critical | Findings at that level |
| | cdk-nag AWS Solutions rules on dev and prod | Any finding not fixed or justified in `infra/lib/nag.ts` |
| Each account (`CitizenshipBaseline` stack) | IAM Access Analyzer, GuardDuty | Findings appear in the console |

Enable the git hooks once per clone: `git config core.hooksPath .githooks`. Never bypass them with `--no-verify`.
Run the infrastructure rules locally: `cd infra && npm run nag`.

**Accepted for now:** 5 high npm findings in the app, all in Expo SDK 54 tooling or `expo-router`'s URL parsing
(denial of service on the client); fixed by the Expo SDK upgrade on the roadmap. Each accepted cdk-nag rule has its
reason in `infra/lib/nag.ts`.

**Owner actions (management account):** enable IAM centralized root access so member accounts have no root login;
an organization CloudTrail trail to S3; Security Hub when the budget allows; rotate third-party keys by hand in each
provider's dashboard (Stripe, PayPal, RevenueCat, Anthropic) at least yearly or when someone leaves.
