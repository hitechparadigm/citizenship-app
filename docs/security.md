# Security and privacy

This page lists the public claims the product makes, what makes each one true, and the controls behind them.
**If a change would break a claim, change the claim (website copy + privacy policy) in the same commit, or don't make the change.**

## Public claims → what makes them true

| Claim (website / privacy policy) | Backed by | Breaks if… |
|---|---|---|
| "Your data stays in Canada (Montreal)" | DynamoDB, S3 content bucket, Cognito, Lambda, Secrets Manager all in `ca-central-1` | A user-data store or processor outside Canada is added |
| "No ads, no trackers, no cookie banner" | No analytics/ad scripts in `app/`, `landing/`, `admin/`; one functional cookie (`app=1`) | Any analytics, pixel, tag manager or ad code is added |
| Website contacts no third party | Fonts self-hosted in `app/public/landing/fonts/`; no CDNs; API on our own domain. CI loads every page in headless Chrome and fails on a request to any host except ours and Stripe/PayPal (`scripts/site-check.mjs`) | A Google Font, CDN script, embed or external image is added (CI fails) |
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
  order; idempotent grants (`PAYREF`). A Stripe `charge.refunded` (full refunds only) or `charge.dispute.created`, and a
  PayPal capture refunded in full or reversed, end the entitlement that payment granted — matched by payment reference, so a
  refund of an old, already-superseded payment never touches a trial, an admin grant or a later purchase
  (`backend/src/lib/entitlements.ts` `revokePremiumForPayment`, `backend/test/payments-refunds.test.ts`).
- **Abuse and cost limits** (the AI coach spends money on every question; all of this runs before the model is called):

  | Control | What it stops | Where |
  |---|---|---|
  | Per-account allowance: free 3 in total, trial 10 a day, paid 50 a day | One account using the model without paying | `backend/src/lib/quota.ts` |
  | One atomic reservation per question (conditional DynamoDB write, released if the model fails) | Parallel requests passing a check-then-increment race | `quota.ts`, `db.ts` |
  | Global daily cap (`coachDailyMax`: prod 3000, dev 500) | Many farmed accounts running up the bill; the worst case is cap × cost per question | `STATS / COACHCAP#<day>` |
  | `backend/test/coach-route.test.ts`: the route itself, with a fake database and model (50 parallel requests, cap, trial, model failure give-back) | A limit that exists in `quota.ts` but isn't used by the route | `backend/test/` |
  | Admin input checks: user ids must be Cognito ids, content ids short text without slashes or control characters, imports validated whole before any write, set-Premium needs a boolean and an existing user, pricing stores known fields only with the key set last | A crafted id or body redirecting a write, a ghost entitlement, a half-imported guide | `backend/src/routes/admin.ts`, `backend/src/lib/pricing.ts`, tested in `backend/test/admin.test.ts` |
  | Atomic coupon counters (`COUPONUSE`) | Lost or over-counted uses; a use count overwriting an admin's edit | `backend/src/lib/pricing.ts`, `backend/test/coupons.test.ts` |
  | `CoachCapReached` alarm | Tells the owner the cap was hit | `infra/lib/stack.ts` |
  | Route throttle on `POST /coach` (5 req/s, burst 10) and 50 req/s elsewhere | Scripted floods | API Gateway stage settings |
  | Input limits (600 characters, 6 turns, 10 reviewed questions) | Large prompts | `backend/src/routes/coach.ts` |
  | App-level body size cap in bytes, checked before `JSON.parse` (16 KB default; a route that legitimately needs more, such as admin content import or saving a progress profile, passes a bigger explicit one) | An oversized request reaching the model call or `reserve()`, relying only on API Gateway's fixed ~10 MB payload ceiling | `backend/src/lib/http.ts` `body()`, tested in `backend/test/http.test.ts` and `backend/test/coach-route.test.ts` |
  | Trial needs a verified email from the ID token, in canonical form (Gmail dots and `+tag` removed), one per email hash | Free trials farmed with throwaway addresses | `backend/src/routes/me.ts`, `backend/src/lib/entitlements.ts`, `backend/src/lib/http.ts` |
  | Premium needs an `x-device-id` header; 3 active devices | Account sharing | `backend/src/lib/devices.ts` |
  | Reply length cap (`checkReply`, a fixed word *and* character budget per reply or per practice item, so a reply with no spaces can't dodge it) | A reply reproducing a Premium lesson wholesale, or running long because the model ignored the prompt's STYLE rule | `backend/src/lib/guard.ts`, tested in `backend/test/guard.test.ts` |
  | Premium content containment in the coach, three layers: a matched excerpt of a Premium-only lesson is trimmed to a short excerpt (`excerptOf()`, a ~500-character budget cut at a sentence boundary) before it reaches a non-paid-Premium caller's model context, while a paid Premium caller (`a.plan === "premium"`) keeps the full excerpt; the "whole guide" fallback (no lesson matched the question) is free lessons only for a free or trial caller, the same `a.plan === "premium"` check (issue #77); and whatever is left is still bounded by the reply cap above (`checkReply()`) | Handing a free or trial caller a full Premium lesson body, whether via a matched excerpt, the no-match fallback, or an overlong reply (e.g. "print every lesson word for word") | `backend/src/routes/coach.ts` `loadGuide()`/`studyMaterial()` (`excerptOf()`, the whole-guide fallback), `backend/src/lib/guard.ts` (`checkReply()`), tested in `backend/test/coach-route.test.ts` and `backend/test/guard.test.ts` |
  | Mode gating: production accepts only Stripe `livemode:true` events, `sk_live`/`rk_live` keys, PayPal `live` and RevenueCat PRODUCTION events | Test-mode payments granting Premium in production | `backend/src/lib/environment.ts` |
  | Deleted-account marker (`DELETED / <sub>`, expires by TTL) | A still-valid token re-creating a deleted account | `backend/src/lib/account.ts` |

  The Anthropic key has its own spend limit in the Anthropic console; AWS Budgets does not cover it.
- **Webhooks:** a missing or placeholder Stripe webhook secret never verifies (tested in `backend/test/stripe-signature.test.ts`). A
  failed signature or shared-secret check on any of the three webhooks (Stripe, PayPal, RevenueCat) logs `WEBHOOK_BAD_SIG <provider>`
  (never the signature, payload or headers), counted by the `WebhookBadSignature` metric filter and alarm (`infra/lib/stack.ts`,
  `backend/test/webhook-bad-sig.test.ts`, issue #79).
- **Least privilege:** the API may invoke only the configured Bedrock model; CI roles are scoped per account and GitHub
  environment (`infra/lib/ci.ts`); accepted exceptions are justified in `infra/lib/nag.ts`.
- **Transport and browser:** HTTPS only (HSTS 2 years, includeSubDomains), `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, CSP `frame-ancestors 'none'; object-src 'none'; base-uri 'self'`.
  CORS allows only our origins (plus localhost for development).
- **Secrets:** Secrets Manager only; never in the repo, logs or chat. `.env` files are git-ignored.
- **Data protection:** the `Alerts` SNS topic is encrypted at rest with its own KMS key (rotation on; CloudWatch alarms from this account and EventBridge may encrypt with it, `infra/lib/stack.ts`); S3 buckets block public access and enforce SSL; DynamoDB point-in-time recovery; deletion
  protection on the prod table and user pools; every log group expires after 30 days. The API access log records route,
  status and timing only (no IP, user agent, token or body).
- **Deletion:** `DELETE /me` removes the user partition, admin index entries and the Cognito user, and writes a
  `DELETED` marker so the old token can't recreate the account. Purchase records stay 7 years for tax.
- **Cognito:** `preventUserExistenceErrors` on both app clients, original email kept on social linking, the app's refresh
  token lasts 90 days. Production allows only the web origins as callbacks and CORS (no `localhost`, no `citizenship://`).
- **Detection:** CloudTrail (multi-region, file validation, 1 year), GuardDuty and Access Analyzer findings of medium
  severity or higher go to the `Alerts` SNS topic through EventBridge.
- **Client:** `allowBackup:false` on Android, a 20 s timeout on API calls, a checkout redirect allowlist on web, admin page
  handlers escape ids. A failed token refresh signs the user out only for `invalid_grant`-type errors, not on network failures.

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
Pipeline hardening: workflows run `npm ci --ignore-scripts`, checkout with `persist-credentials: false`, and give
only the `release` job of `Deploy prod` write access. Dependabot (`.github/dependabot.yml`) opens update PRs for npm
and Actions after a cooldown (7 days, 14 for major versions) so brand-new releases are not proposed at once; security
updates ignore the cooldown. GitHub vulnerability alerts are on.
**Accepted infrastructure scanner findings** (checkov on the synthesized templates; decided 2026-12-03 by the builder session the owner delegated to, citizenship-app #70; the security reviewer checks future scans against this list):
- `CKV_AWS_117` Lambda outside a VPC: there are no private resources to reach; DynamoDB and S3 are called through IAM-authorised AWS endpoints. A VPC would add NAT cost and cold-start time for no protection.
- `CKV_AWS_116` no dead-letter queue: every function is invoked synchronously (API Gateway, the Cognito trigger, CloudFormation custom resources); a DLQ only catches asynchronous invocations.
- `CKV_AWS_158` log groups without a customer-managed key: CloudWatch Logs encrypts at rest by default, and the logs hold no personal data by design (see Data protection).
- `CKV_AWS_149` `PaymentSecrets` on the AWS-managed key: no longer applies since ADR 0008 — the stack imports this secret by ARN instead of creating it, so there is no `AWS::SecretsManager::Secret` resource here for checkov to scan. The secret itself (created once, out of band) is still on the AWS-managed key; a customer key would matter for cross-account use, which there is none of.
- `CKV_AWS_173` Lambda environment variables on the default key: they hold no secrets (those are in Secrets Manager).
- `CKV_AWS_21` Web and Admin buckets unversioned: their files are rebuilt from git on every deploy. The content bucket is versioned.
- `CKV_AWS_95` (API access logging) is a false positive: `accessLogSettings` is set on the stage.

**Accepted risks (reviewed):** no WAF yet (roadmap); no Bedrock Guardrails (the prompt, the server-side reply checks and
the eval set cover scope); CSP does not restrict scripts because the pages use inline scripts; tokens are stored in
`AsyncStorage`/`localStorage` rather than `expo-secure-store`; Lambda concurrency is 10 per account until AWS raises it;
GitHub branch protection and required reviewers need a paid plan, so `Deploy prod` is started by hand.
**Known follow-ups:** a device-limit race on parallel sign-ins. A paid discount code can be used
by as many customers as have a checkout open at once beyond `maxUses` (a free code cannot). (Stripe dispute and PayPal
refund webhooks are handled as of issue #27.)

**Dependabot alerts triage (issue #46, 2026-12-03):** GitHub lists 31 open alerts on `main`: 30 in `app/package-lock.json`,
1 in `infra/package-lock.json`, none in `backend`. Each npm package below is a transitive dependency of Expo SDK 54
(`expo`, `expo-router`, `@expo/cli`, `@expo/metro-config`, `metro`). Nothing here is reachable from the Lambda or the
deployed web build: the app's `npm audit` gate stays at critical (`ci.yml`) and reports none. The fixes need a major
version of the package, which Expo SDK 54 pins, so they ship with the SDK upgrade (#65) and Dependabot's `app` ignore
rule for `expo*`, `react*` and `@expo/*` stays. Re-check the table when #65 lands.

| Alerts | Package (installed, fixed in) | Class | Reason | Status |
|---|---|---|---|---|
| 13 to 21, 23 to 30, 32, 33 (19) | `tar` 7.5.24 (8.0.2) via `@expo/cli` | Development tooling | Reads archives while `expo` prebuilds and installs templates on a developer machine. The app never extracts tar files at run time. | Accepted until #65 (major) |
| 1 to 4 (4) | `postcss` 8.4.49 (8.5.23) via `@expo/metro-config` | Development tooling | Needs attacker-controlled CSS with a `sourceMappingURL` comment. Metro processes only our own CSS at build time. | Accepted until #65 (pinned) |
| 6, 7 (2) | `image-size` 1.2.1 (2.0.3) via `metro` | Development tooling | Metro reads image sizes from our own assets in the repository during bundling. | Accepted until #65 (major) |
| 5, 8 (2) | `decode-uri-component` 0.2.2 (0.5.1) via `expo-router` → `query-string` | Reachable in client code, low impact | Denial of service on a malformed percent-encoded URL: the tab that opened it slows down. No data access and no server effect. | Accepted until #65 (major) |
| 9, 11 (2) | `minimatch` 9.0.9 (11.0.8) via `@expo/cli` | Development tooling | Glob matching of our own file patterns at build time. | Accepted until #65 (major) |
| 10 (1) | `glob` 13.0.7 (14.0.6) via `@expo/config` | Development tooling | The `ignore` option is set by Expo's own code, not by user input. | Accepted until #65 (major) |
| 31 (1) | `esbuild` 0.24.2 (0.28.2), `infra` | Development tooling | The development server is never started: CDK uses esbuild only to bundle the Lambda. | Fixed: `infra/package.json` now `^0.28.2` |

Each accepted cdk-nag rule has its reason in `infra/lib/nag.ts`.

**Owner actions (management account):** enable IAM centralized root access so member accounts have no root login;
an organization CloudTrail trail to S3; Security Hub when the budget allows; rotate third-party keys by hand in each
provider's dashboard (Stripe, PayPal, RevenueCat, Anthropic) at least yearly or when someone leaves.
