# Threat model

Owner: the architect role. Risk acceptance: the owner. Review it when a trust boundary changes.
Last reviewed: 2026-12-03 (issue #71). Basis: `infra/lib/stack.ts`, `backend/src/index.ts`, `docs/security.md`, `docs/architecture.md`.

This page lists threats per trust boundary and the control that answers each one. `docs/security.md` holds the public claims,
the full control list and the dependency-alert triage; this page points to it instead of repeating it. A control cited
only as "security.md" has no code path verified in this review; the reviewer-agent checks those in the next security review.

## Assets

| Asset | Why it matters | Where it lives |
|---|---|---|
| Learner accounts and email addresses | Personal data; the privacy policy promises storage in Canada | Cognito app pool, DynamoDB `PROFILE`/`USERS` (`infra/lib/stack.ts`: `Users`, `Table`) |
| Premium entitlement and device list | Revenue; only the server may grant it | DynamoDB `ENT#premium`, devices (`backend/src/lib/entitlements.ts`, `devices.ts`) |
| Payment state and provider keys | Money; keys can create charges or forge grants | Secrets Manager `PaymentSecrets` (`stack.ts`), DynamoDB `PURCHASE#`, `PAYREF` |
| Premium content (`full.json`, lessons, answers) | The paid product | S3 `ContentBucket`, served by 10-minute signed URLs from `GET /content/full` |
| Admin panel and admin pool | Can change content, prices, Premium and users | `AdminDist`, Cognito `AdminUsers` (TOTP required), `/admin/*` routes |
| AI coach budget | Each question costs money | `backend/src/routes/coach.ts`, `lib/quota.ts`; Anthropic key in `PaymentSecrets` |
| Content accuracy | The product is correct *Discover Canada* material | `content/source/*`, DynamoDB content records |
| Deploy pipeline and AWS accounts | Control of everything above | GitHub Actions OIDC roles (`infra/lib/ci.ts`), two AWS accounts (dev, prod) |
| Audit trail | Needed to investigate incidents | CloudTrail, API access log (`ApiAccessLogs`), `infra/lib/baseline.ts` |

## Trust boundaries and data flows

```mermaid
flowchart LR
  subgraph Untrusted["Untrusted: internet"]
    learner([Learner browser or app])
    attacker([Anonymous caller])
    adminU([Admin browser])
  end
  subgraph Providers["Third parties"]
    stripe[Stripe]
    paypal[PayPal]
    rc[RevenueCat]
    llm[Anthropic API / Bedrock]
    idp[Google / Facebook]
  end
  subgraph Edge["B2: CloudFront"]
    web[WebDist: app + website]
    adm[AdminDist: admin panel]
  end
  subgraph Account["AWS ca-central-1 (B3: API and data)"]
    apigw[API Gateway HTTP API<br/>JWT authorizers, throttles]
    fn[Lambda Api]
    ddb[(DynamoDB)]
    s3[(Content bucket)]
    sm[Secrets Manager]
    cup[Cognito app pool]
    cap[Cognito admin pool]
  end
  subgraph Pipeline["B6: build and deploy"]
    gh[GitHub Actions] -- OIDC role --> Account
  end
  learner -- "B1 HTTPS" --> web
  adminU -- "B1 HTTPS" --> adm
  learner & attacker -- "B1 HTTPS + JWT" --> apigw
  adminU -- "B1 HTTPS + admin JWT" --> apigw
  stripe & rc & paypal -- "B4 signed webhook" --> apigw
  paypal -. "B4 capture re-checked" .-> fn
  apigw --> fn --> ddb & s3 & sm
  fn -- "B5 question text only" --> llm
  learner -- "sign-in" --> cup
  idp -- "OAuth" --> cup
  adminU -- "sign-in + TOTP" --> cap
```

| Id | Boundary | Crossing |
|---|---|---|
| B1 | Internet to CloudFront and API Gateway | All client traffic, HTTPS only |
| B2 | CloudFront to S3 buckets | Origin access control; buckets block public access |
| B3 | API Gateway to Lambda to data | JWT authorizers, then handler checks |
| B4 | Payment providers to the API | Public webhook routes that verify their own signatures |
| B5 | Lambda to the model provider | Learner question and study material leave the account |
| B6 | GitHub to AWS | OIDC roles, a person starts the prod deploy (ADR 0007) |

## Threats (STRIDE)

Likelihood and impact: low, medium or high. Status: mitigated, open (#n) or accepted (see Accepted risks).

| Id | Boundary | STRIDE | Threat | L | I | Mitigation and control | Status |
|---|---|---|---|---|---|---|---|
| T-01 | B1 | Spoofing | Forged or replayed learner token used on `/me`, `/coach`, `/pay/*` | L | H | `HttpJwtAuthorizer "Jwt"` checks issuer and app-client audience (`stack.ts`); user id comes from the token, never the body (`.kiro` security rules); `preventUserExistenceErrors` on both clients | mitigated |
| T-02 | B1 | Spoofing | Social sign-in used to take over an existing email account | M | H | Linking only on a verified, canonical email in `backend/src/triggers/preSignUp.ts` (`decideLink`); the trigger role is limited to the app pool ARN (`PreSignUpPoolAccess` in `stack.ts`) | mitigated |
| T-03 | B1 | Spoofing | App user token presented on `/admin/*` | L | H | Separate admin pool and `AdminJwt` authorizer (different issuer and audience); `requireAdmin` checks the exact `admin` group (`backend/src/index.ts`, `lib/http.ts`) | mitigated |
| T-04 | B1 | Spoofing | Admin password guessed or phished | M | H | Admin pool: no self sign-up, 12+ character password, TOTP required, 12-hour refresh (`stack.ts` `AdminUsers`, `AdminPanelClient`) | mitigated |
| T-05 | B1 | Tampering | Client sends its own price, discount or Premium flag | M | H | Price from `computeOffer`; Premium only via `grantPremium`/`startTrial` (`backend/src/lib/pricing.ts`, `entitlements.ts`); tests `backend/test/coupons.test.ts` | mitigated |
| T-06 | B1 | Tampering | Crafted ids or bodies on admin routes redirect a write or half-import content | L | H | Input validation and whole-bundle validation before write (`backend/src/routes/admin.ts`); `backend/test/admin.test.ts` | mitigated |
| T-07 | B1 | Tampering | Stored XSS in the admin panel through content text or ids | L | H | `esc()` for text and ids, `JSON.stringify` in inline handlers (`admin/index.html`, per `docs/security.md`). The CSP does not restrict scripts, so escaping is the only barrier | open: see accepted risk A-03 |
| T-08 | B1 | Repudiation | An admin change (price, Premium, content) cannot be traced to a person | M | M | CloudTrail covers AWS calls only; the API access log has route, status and timing, no user (`stack.ts` `ApiAccessLogs`, by design for privacy). Content writes, Premium grants/revocations and Who's who now carry the admin's Cognito sub in DynamoDB (`updatedBy` on the item, or an `ADMINLOG` row for a delete or a config overwrite) — never in CloudWatch (`backend/src/routes/admin.ts`, `docs/data-model.md`); `backend/test/admin.test.ts` (#78). Pricing changes (`PUT /admin/pricing`) are not yet stamped, see Gaps | mitigated for content/Premium/officials; open for pricing |
| T-09 | B1 | Information disclosure | Premium content fetched without paying | M | H | `/content/full` needs a JWT and `premiumHere`; the bucket blocks public access; `/free.json` is the only public content behavior (`stack.ts` `WebDist`); signed URL lifetime 10 minutes | mitigated |
| T-10 | B1 | Information disclosure | Token theft from the browser (XSS) | L | H | Tokens in `localStorage`/`AsyncStorage`; CSP limits framing only; website and app have no third-party scripts (`scripts/site-check.mjs` in CI) | accepted (A-02, A-03) |
| T-11 | B1 | Information disclosure | Logs leak emails, tokens or bodies | L | M | Access log format has no IP, user agent, token or body (`stack.ts`); 30-day retention; gitleaks and `scripts/secret-scan.sh` | mitigated |
| T-12 | B1 | Denial of service | Request flood raises cost or exhausts Lambda | M | M | Stage throttle 50 req/s, burst 100; `POST /coach` 5 req/s, burst 10; `ApiThrottles`, `ApiServerErrors`, `AccessLogVolume` alarms; AWS Budget email (`stack.ts`). No WAF | accepted (A-01) |
| T-13 | B1 | Denial of service | Lambda concurrency of 10 is used up by one client | M | M | Throttle limits plus `ApiThrottles` alarm. Concurrency is an account quota | accepted (A-05) |
| T-14 | B1 | Elevation of privilege | Free account uses Premium features by sharing credentials | M | M | Premium needs `x-device-id`; 3 devices, enforced with an atomic per-device reservation (`backend/src/lib/devices.ts`). Parallel sign-ins can no longer pass the limit | mitigated (#28) |
| T-15 | B1 | Elevation of privilege | Trial farmed with throwaway or alias emails | M | M | Verified, canonical email; one trial per hash in `TRIALEMAIL` (`routes/me.ts`, `lib/entitlements.ts`, `lib/http.ts`) | mitigated |
| T-16 | B2 | Tampering | Web or admin bucket content replaced | L | H | Buckets block public access and enforce SSL; written only by the CI role and `scripts/deploy-frontends.mjs`; CloudFront reads through origin access control (`stack.ts`) | mitigated |
| T-17 | B2 | Spoofing | DNS or certificate takeover of the domain | L | H | Route 53 zone in the prod account, ACM certificates, HSTS 2 years with `includeSubdomains` (`stack.ts` `SecurityHeaders`). DMARC is `p=none` (monitoring only), so mail spoofing of the domain is not blocked | accepted (A-07) |
| T-18 | B4 | Spoofing | Forged Stripe or RevenueCat webhook grants Premium | M | H | Stripe HMAC-SHA256, 5-minute tolerance, constant-time compare; placeholder secret never verifies (`backend/test/stripe-signature.test.ts`); RevenueCat shared secret of 24+ characters; a failed signature check on any of the three webhooks logs `WEBHOOK_BAD_SIG <provider>` (no payload or headers), counted by the `WebhookBadSignature` metric filter and alarm (`stack.ts`, `backend/test/webhook-bad-sig.test.ts`, issue #79) | mitigated |
| T-19 | B4 | Tampering | Test-mode payment grants Premium in production | M | H | Mode gating in `backend/src/lib/environment.ts`: prod accepts only live events and keys; `ENV_NAME` set in `stack.ts` | mitigated |
| T-20 | B4 | Tampering | PayPal capture for a different amount or order | L | H | Capture re-checked against the stored order amount and currency (`routes/payments.ts`, per `docs/api.md`) | mitigated |
| T-21 | B4 | Repudiation | Webhook replay grants twice; a refund or lost dispute is not recorded | M | M | Idempotent grants by `PAYREF` (`putIfAbsent`). Stripe `charge.refunded`/`charge.dispute.created` and PayPal `PAYMENT.CAPTURE.REFUNDED`/`REVERSED` end the exact entitlement the payment granted, matched by payment reference and idempotent on replay (`backend/src/lib/entitlements.ts` `revokePremiumForPayment`, issue #27) | mitigated |
| T-22 | B4 | Information disclosure | Payment provider keys leaked from the repository or logs | L | H | Secrets Manager only; `scripts/set-secret.sh`; pre-commit `secret-scan.sh`; gitleaks over history in `ci.yml`; seeded values are placeholders | mitigated |
| T-23 | B3 | Tampering | Concurrent requests defeat a limit (coach quota, coupon use) | M | M | Atomic conditional writes (`quota.ts`, `db.ts`); `backend/test/coach-route.test.ts` fires 50 parallel requests. A paid code can pass `maxUses` by the number of open checkouts | accepted (A-08) |
| T-24 | B3 | Elevation of privilege | Lambda role used for more than the app needs | L | H | Role limited to the table, content bucket, one secret, `AdminDeleteUser` on the app pool and one Bedrock model (`stack.ts`); cdk-nag in CI with reasons in `infra/lib/nag.ts` | mitigated |
| T-25 | B3 | Denial of service | Data loss by deletion or bad write | L | H | DynamoDB point-in-time recovery, deletion protection and `RETAIN` in prod; S3 versioning on the content bucket with 90-day rollback (`stack.ts`) | mitigated |
| T-26 | B3 | Repudiation | A deleted account is recreated by a still-valid token | L | M | `DELETED` marker with TTL (`backend/src/lib/account.ts`) | mitigated |
| T-27 | B5 | Information disclosure | Personal data or Premium material sent to the model provider | M | M | Only the question and study material go out, no name, email or account id; conversations not stored; provider disclosed in the privacy policy (`docs/security.md`); the unfiltered whole guide (every lesson's full body at once) is never built for a free or trial caller whose question matched no lesson — only the free lessons (`backend/src/routes/coach.ts` `loadGuide()`/`studyMaterial()`); a matched excerpt of a Premium-only lesson is trimmed to a short excerpt (`excerptOf()`, a character budget cut at a sentence boundary) before it reaches a non-paid-Premium caller's model context — the containment boundary is in `studyMaterial()` itself, not only in the reply's word/character cap (`guard.ts`) downstream (issues #77, #84) | mitigated |
| T-28 | B5 | Tampering | Prompt injection makes the coach leave scope, leak the prompt or link outside canada.ca | M | M | Prompt SCOPE, SAFETY AND SECRECY section; server-side reply checks (`backend/src/lib/guard.ts`: off-topic marker, prompt-leak canaries, non-canada.ca links, and a hard word-budget cut independent of the model following the STYLE rule); 600-character and 6-turn limits; 39-case eval `scripts/coach-eval.mjs`. No Bedrock Guardrails | accepted (A-04) |
| T-29 | B5 | Denial of service | Coach spend runs away | M | M | Per-account atomic reservation, global daily cap `coachDailyMax` (`COACH_DAILY_MAX` in `stack.ts`), `POST /coach` throttle, `CoachCapReached` alarm, Anthropic console spend limit (not covered by AWS Budgets) | mitigated |
| T-30 | B6 | Tampering | Malicious dependency or workflow change reaches production | M | H | `npm ci --ignore-scripts`, pinned Actions, Dependabot cooldown, `npm audit` gate, `persist-credentials: false` (`docs/security.md`); prod deploy started by a person after reading the diff (ADR 0007). No required reviewers (paid plan) | accepted (A-09) |
| T-31 | B6 | Elevation of privilege | CI role abused to deploy to the wrong account | L | H | Roles scoped per account and GitHub environment (`infra/lib/ci.ts`); `infra/bin/app.ts` refuses the wrong account | mitigated |
| T-32 | B6 | Information disclosure | Unfixed vulnerable dependencies in the Expo toolchain | L | L | Triage table in `docs/security.md` (issue #46); none reach the Lambda or deployed build; revisit with #65 | accepted (A-10) |
| T-33 | All | Repudiation | An attack goes unnoticed | M | M | CloudTrail (multi-region, file validation), GuardDuty and Access Analyzer findings to the `Alerts` topic (`stack.ts` rules `GuardDutyFindings`, `AccessAnalyzerFindings`; `infra/lib/baseline.ts`) | mitigated |

## Accepted risks

These come from the "Accepted risks (reviewed)" and "Known follow-ups" paragraphs of `docs/security.md`. No ADR records them yet, so the
owner confirms them at gate G2. "Accepted by" is blank until then.

| Id | Risk | Accepted by | Date | Review by |
|---|---|---|---|---|
| A-01 | No WAF in front of CloudFront or the API; only throttles and alarms (roadmap item) | pending owner | | before paid launch |
| A-02 | Tokens in `AsyncStorage`/`localStorage` instead of `expo-secure-store` | pending owner | | with #65 |
| A-03 | CSP does not restrict scripts because pages use inline scripts | pending owner | | when inline scripts are removed |
| A-04 | No Bedrock Guardrails; prompt, server reply checks and eval set cover scope | pending owner | | next `PROMPT_VERSION` change |
| A-05 | Lambda concurrency is 10 per account until AWS raises it | pending owner | | when quota is raised |
| A-06 | Device-limit race on parallel sign-ins | mitigated (#28, 2026-12-09) | | closed, superseded by an atomic reservation |
| A-07 | DMARC at `p=none` | pending owner | | before bulk mail |
| A-08 | A paid code can pass `maxUses` by the number of open checkouts | pending owner | | |
| A-09 | No branch protection or required reviewers (paid plan); mitigated by the manual prod deploy | pending owner | | when the plan changes |
| A-10 | Dependabot alerts in the Expo toolchain, per the triage table in `docs/security.md` | pending owner | | when #65 lands |

## Gaps found while writing this page

- T-08: `PUT /admin/pricing` (`backend/src/lib/pricing.ts`, `savePricing`) still does not record which admin changed a price, sale or coupon. The other four write paths named in #78 (content upsert/remove/import, Premium grants, Who's who) now do. A reviewer should decide whether pricing needs the same treatment or is an accepted gap.
