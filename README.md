# 🍁 True North Pass

**Canadian citizenship test prep in English and French** — [truenorthpass.ca](https://truenorthpass.ca)

One Expo codebase runs the study app on **web, iOS and Android**. A static website, a browser admin panel and a
serverless backend complete it, all on **AWS in Montreal (ca-central-1)**. Built in Canada; no ads, no trackers.

> **Working on this repo (people or AI agents):** read [`AGENTS.md`](AGENTS.md) first. Deep docs are in
> [`docs/`](docs/README.md) and Kiro specs in [`.kiro/specs/`](.kiro/specs/).

## Free and Premium

| | Free | Premium |
|---|---|---|
| Practice tests (20 questions) | 3, no account needed | Unlimited exam simulator (45 min) |
| Question bank | 60 questions in the free tests | All 699 |
| Lessons with audio | Chapter 1, Rights and Responsibilities (5 lessons) + a preview of every other lesson | All 64 |
| Review of mistakes | Up to 5 per test | Every mistake |
| Progress and readiness score | Best scores on the device | Saved and synced |
| Smart test, flashcards, stories, AI coach | — | ✓ |
| Question of the day, Who's who, "Your province" practice, fun quiz | ✓ | ✓ |
| English and French | ✓ | ✓ |

**Premium** is a one-time payment (CAD $14.99 base) for **12 months**, on up to **3 devices**. No subscription.
New accounts can try it **free for 7 days**. Prices, sales, codes and the trial are set in Admin → Pricing.

## Architecture

```mermaid
flowchart LR
  web["Website + web app<br/>CloudFront + S3"] --> api["API Gateway<br/>api.truenorthpass.ca"]
  mob["iOS / Android app"] --> api
  adm["Admin panel<br/>(TOTP sign-in)"] --> api
  api --> fn["Lambda (one router)"]
  fn --> db[("DynamoDB<br/>single table")]
  fn --> s3[("S3<br/>free.json / full.json")]
  fn --> sec["Secrets Manager"]
  fn --> ai["Bedrock<br/>AI coach"]
  api -.->|sign-in| cog["Cognito<br/>app pool + admin pool"]
  stripe["Stripe"] -- "webhook" --> api
  paypal["PayPal"] -- "capture" --> api
  rc["RevenueCat<br/>Apple / Google"] -- "webhook" --> api
```

- **Content** is edited in Admin and published as JSON bundles to S3; apps cache them and work offline.
- **Payments:** Stripe or PayPal on the web; Apple/Google in-app purchase through RevenueCat on phones. All grant the
  same entitlement, so one purchase works everywhere. The server computes every price.
- **Data stays in Canada:** every stateful service is in ca-central-1. The website loads nothing from third parties.

More diagrams (AWS deployment, URL routing, purchase and trial flows, content publishing, share loop):
[`docs/architecture.md`](docs/architecture.md).

## Repository

| Folder | What |
|---|---|
| `app/` | Expo (React Native) app — web, iOS, Android |
| `backend/` | Lambda API (TypeScript, no payment SDKs) |
| `infra/` | AWS CDK — everything is created by `cdk deploy` |
| `landing/` | Website generator: home page, fun quiz, share pages, legal pages, share images |
| `admin/` | Single-file admin panel |
| `content/` | Questions and lessons → `build.mjs` → `seed.json` + bundled `free.json` |
| `scripts/` | Deploy, content publish, admin invite, deploy status, smoke test, push guard, secret and doc checks ([list](.kiro/steering/structure.md)) |
| `docs/`, `.kiro/` | Documentation, decision records, Kiro steering and specs |

## Run locally

```bash
cd app && npm install && npx expo install --fix
npx expo start --web     # or press i / a for simulators
```

Without `app/.env` the app runs in **demo mode** (offline, bundled free tests, no sign-in or payments) — handy for UI work.

## Deploy from scratch

1. **AWS accounts.** Dev and prod are separate accounts (`citizenship-dev`, `citizenship-prod`); settings for each are in
   `infra/cdk.json` → `environments`. Steps for a new environment: [`docs/environments.md`](docs/environments.md).
2. **First deploy of an environment** (by a person): `cd infra && npm install && npm run ci:<env>` (GitHub Actions role),
   then `npm run deploy:<env>` (writes `../cdk-outputs.<env>.json`) and `node scripts/deploy-frontends.mjs --env <env>`.
3. **After that, GitHub Actions deploys** ([`docs/ci-cd.md`](docs/ci-cd.md)): every push to `main` deploys dev;
   production deploys when you run Actions → **Deploy prod**. Enable the git hooks once: `git config core.hooksPath .githooks`.
4. **Admin:** `node scripts/make-admin.mjs you@example.com --env prod`. Sign in at the admin URL, set a
   12+ character password and scan the QR code with an authenticator app (sessions last 12 hours).
5. **Content:** `node scripts/publish-content.mjs --env prod` (or Admin → **Import** `content/dist/seed.json` →
   **Publish content**). Dev gets the repo's content on every deploy.
6. **Payments, sign-in providers, domain:** see the sections below.

Everyday deploys, smoke checks and incident steps: [`docs/operations.md`](docs/operations.md).

## Payments setup

Put the values in the **PaymentSecrets** secret (Secrets Manager; ARN in the outputs). Start with test keys.

| Key | Where |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys (use a **restricted** key in live mode) |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Webhooks → endpoint `<ApiUrl>/pay/stripe/webhook`, events `checkout.session.completed`, `charge.refunded` |
| `PAYPAL_CLIENT_ID`, `PAYPAL_SECRET`, `PAYPAL_ENV` | developer.paypal.com → Apps & Credentials (`sandbox`, then `live`) |
| `REVENUECAT_WEBHOOK_AUTH` | A long random string, also pasted in RevenueCat → Webhooks → Authorization header (`<ApiUrl>/pay/revenuecat/webhook`) |

Placeholder values hide that payment button in the app. Stripe test card: `4242 4242 4242 4242`, any future date, any CVC.

**Mobile in-app purchase:** product `premium_12m` — App Store: Non-Renewing Subscription; Google Play: consumable
in-app product. In RevenueCat attach it to entitlement **`premium`** in the current offering, and put the public SDK keys
in `app/.env` (`EXPO_PUBLIC_RC_IOS_KEY`, `EXPO_PUBLIC_RC_ANDROID_KEY`). Build with `npx eas build` (purchases need a
dev build, not Expo Go).

**Premium rules (server-side):** 12 months; buying again within 30 days of the end adds 12 months; each payment counts
once; up to 3 devices (unused 30 days → dropped); 8+ new devices or 6+ removals in 30 days → flagged in Admin.

## AI study coach

The coach and Admin's "✨ Write with AI" use **Claude Haiku 5.5** (`backend/src/lib/llm.ts`): the **Anthropic API** when
`ANTHROPIC_API_KEY` is in the PaymentSecrets secret, otherwise **Amazon Bedrock** with the model in
`infra/cdk.json` → `environments.<env>.bedrockModel` (request model access in the Bedrock console, ca-central-1).
`AccessDeniedException` in the logs means Bedrock model access isn't granted yet.
Each question sends the model only the lessons that match it (keyword search, `backend/src/lib/retrieval.ts`, about 3–5k
tokens), plus the linked lesson when explaining practice questions; if the question can't be matched (another language),
it sends the whole guide (about 30k tokens). Daily stats `COACH#<date>` count `mode_excerpts` and `mode_whole`.
**Language:** the coach answers in French when the question is written in French or the app is in French (the learner's
choice, or the phone/browser language when set to Automatic); English only when both are English. A question in another
language is answered in that language with the key terms in the app's language. Errors shown to the learner are in the
same language (`backend/src/lib/language.ts`).
**Guardrails and quality:** the prompt limits the coach to the study guide (off-topic requests get a polite refusal in the
learner's language, immigration advice is sent to IRCC, instructions inside a question are ignored); the server also
replaces replies that leak the prompt and strips non-canada.ca links (`backend/src/lib/guard.ts`). `node scripts/coach-eval.mjs --env dev`
runs 36 fixed test questions (in scope, French, other languages, off-topic, prompt attacks, multi-chapter sessions) and
is the way to check a prompt change or compare models: set `coachModel` in `infra/cdk.json` for dev, deploy, run it.
No question or answer text is stored; daily stats count tokens, lessons asked about, refusals, model and prompt version.
Limits: free accounts 3 questions in total, trial 10 a day, paid Premium 50 a day, and a global daily cap (`coachDailyMax`:
prod 3000, dev 500) so the model bill has a ceiling. Each question reserves its place with one atomic write before the model is
called (`backend/src/lib/quota.ts`, controls in `docs/security.md`). Read errors:

```bash
LG=$(aws logs describe-log-groups --log-group-name-prefix CitizenshipApp-ApiLogs --query "logGroups[0].logGroupName" --output text --profile citizenship-prod --region ca-central-1)
aws logs tail "$LG" --since 3h --filter-pattern '?bedrock ?ERROR' --profile citizenship-prod --region ca-central-1
```

## Sign in with Google and Facebook

People get **one account per email** whichever button they use (a pre-sign-up trigger links them).

1. Copy the **SocialRedirectUri** output (`https://auth.truenorthpass.ca/oauth2/idpresponse`).
2. **Google** (console.cloud.google.com → Google Auth Platform): web client, redirect URI = SocialRedirectUri, scopes
   openid/email/profile, privacy policy URL, publish the app.
3. **Facebook** (developers.facebook.com): Facebook Login use case, permission `email`, redirect URI = SocialRedirectUri,
   privacy policy and data-deletion URLs, switch to Live.
4. Store secrets: `aws secretsmanager create-secret --name citizenship/social --secret-string '{"GOOGLE_CLIENT_SECRET":"…","FACEBOOK_APP_SECRET":"…"}'`.
5. Put the client IDs in `infra/cdk.json` → `environments.<env>.googleClientId` / `facebookAppId` and deploy.

## Domain and email

`infra/cdk.json` → `environments.prod.domain` = `truenorthpass.ca` (registered in Route 53); dev uses `dev.truenorthpass.ca`,
a zone in the dev account delegated from prod's ([`docs/environments.md`](docs/environments.md)). Each deploy creates:

| Address | What |
|---|---|
| `truenorthpass.ca`, `www.` | Website and web app |
| `admin.` | Admin panel |
| `api.` | API |
| `auth.`, `adminauth.` | Sign-in pages (app, admin) |

Certificates: wildcard in us-east-1 (`CitizenshipCerts`, for CloudFront and Cognito) and `api.` in ca-central-1.
Email (prod only): SES DKIM records (tokens in `cdk.json` → `environments.prod.sesDkimTokens`), SPF, DMARC, and MX to
ImprovMX for free forwarding.
Request SES production access before launch.

## Content

- **Day to day:** Admin — edit questions (EN/FR), lessons, free tests, Who's who; then **Publish content**.
- **In bulk:** edit `content/source/*.mjs` → `node content/build.mjs` → commit (dev gets it on the next deploy) →
  `node scripts/publish-content.mjs --env prod`.
- Every question must match *Discover Canada*; French comes from *Découvrir le Canada*. Rules: [`.kiro/steering/content.md`](.kiro/steering/content.md).

## Website

`landing/build.mjs` writes the bilingual website into `app/public/landing/` (run automatically by
`deploy-frontends.mjs`): home page, practice questions, the **"How Canadian are you?"** quiz (5 guide + 5 fun
questions from 120+ in `content/source/fun.mjs`, a share page per score), "I passed" share pages, legal pages, sitemap.
Share images: `python3 landing/og.py && python3 landing/og-quiz.py`. `/` shows the website until a visitor has finished
app setup. Fonts are self-hosted. Design rules: [`.kiro/steering/website.md`](.kiro/steering/website.md).

**Legal pages** (privacy, terms with refunds, data deletion; EN/FR) publish once `landing/legal.config.json` has the
operator name, contact email, province and refund days.

## Promotion

- **Launch offer:** create a code in Admin → Pricing (e.g. `QUIZ30`), set it as the quiz offer in **Promotion**. It shows
  on the quiz result and the home-page banner and disappears when it expires or runs out.
- **Free trial:** `trialDays` in Promotion (default 7, 0 = off); one per account and per email.
- **Channels:** any link with `?src=name` is credited at sign-up; Admin → Channels shows sign-ups, trials, purchases and
  revenue per channel and makes links for you.

## Before launch

- **Copyright:** *Discover Canada* is © Crown (IRCC). Ship original study notes and questions, link to the free guide,
  and don't use Government of Canada symbols.
- **Disclaimer:** the app says it isn't affiliated with the Government of Canada — keep it.
- **Stores:** account deletion and purchase restore are built in; mobile builds never show Stripe or PayPal.
- **Checklist:** legal pages, Stripe live mode, SES production access, social sign-in — see [`docs/roadmap.md`](docs/roadmap.md).

## Costs

About **$1–5 a month** at low volume (Lambda, API Gateway, DynamoDB on demand, S3, CloudFront; Cognito free to 10k
monthly users) plus the domain. AI coach: well under a cent per question. Payment fees: Stripe 2.9% + $0.30, PayPal
about the same, Apple/Google 15% under their small-business programs.
