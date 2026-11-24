# 🍁 True North Pass

Study app for the Canadian citizenship test. One codebase runs on **web, Android and iOS**. A simple **browser admin panel** manages the content, and the whole backend runs on **AWS**.

| | Free | Premium (one-time, 12 months, up to 3 devices) |
|---|---|---|
| 3 full practice tests (20 questions each), no account needed | ✓ | ✓ |
| Answers + explanations; retry up to 5 missed questions per test | ✓ | All mistakes |
| Question of the day, Who's who, fun "How Canadian are you?" quiz | ✓ | ✓ |
| Lessons with text-to-speech | First lesson of each chapter (+ previews) | All 16 |
| Full bank (660 questions), exam simulator (20 random, 45 min), smart test, flashcards | — | ✓ |
| Saved progress, readiness score, daily plan for your test date | — | ✓ |
| English and French | ✓ | ✓ |

New accounts can try Premium free for 7 days (configurable). Free users' results aren't saved on the server; the best
score of each free test is kept on the device.

**Working on this repo (people or AI agents):** start with [`AGENTS.md`](AGENTS.md), then [`docs/`](docs/README.md)
(architecture diagrams, data model, API, operations, security, decisions) and the Kiro specs in [`.kiro/specs/`](.kiro/specs/).

---|---|---|
| 3 full practice tests (20 questions each) | ✓ | ✓ |
| Answers + explanations after each test | ✓ | ✓ |
| Saved progress, history, readiness score | — | ✓ |
| Full question bank, exam simulator (20 random, 45 min) | — | ✓ |
| Practice by chapter, review of mistakes, all-questions mode | — | ✓ |
| All lessons with text-to-speech audio, full glossary | 1 preview lesson | ✓ |
| Offline, dark mode, reminders, EN / FR / UK interface | ✓ | ✓ |

Free users can take the 3 tests without creating an account. Their results are shown but never saved: **progress is the paid feature**.

---

## Repository layout

```
app/        Expo (React Native) app — web, iOS, Android
admin/      Single-file browser admin panel (static HTML)
backend/    AWS Lambda API (TypeScript, no SDK dependencies for payments)
infra/      AWS CDK stack — everything is created by `cdk deploy`
content/    Source questions & lessons → build.mjs → seed.json + app/src/data/free.json
scripts/    Deploy helpers
```

## Architecture

```
 iOS / Android app ──┐                          ┌── Cognito (sign-in: email, Google, Facebook)
 Web app (CloudFront)├── API Gateway (HTTP) ── Lambda ──┼── DynamoDB (content, users, purchases, progress)
 Admin (CloudFront) ─┘                          ├── S3 content bucket → free.json (public via CloudFront)
                                                │                     → full.json (signed URL, premium only)
                                                └── Secrets Manager (Stripe / PayPal / RevenueCat keys)
 Stripe ─webhook─▶ /pay/stripe/webhook     PayPal ─capture─▶ /pay/paypal/capture
 Apple/Google IAP ─▶ RevenueCat ─webhook─▶ /pay/revenuecat/webhook
```

* **Content is published as JSON bundles.** Admins edit in DynamoDB, then click **Publish** to write `free.json` and `full.json` to S3. Apps cache the bundle, so they work offline.
* **Payments:** in Canada, Apple and Google require their own in-app purchase for unlocking digital content inside mobile apps. So:
  * **Web:** Stripe Checkout (cards, Apple Pay, Google Pay) or PayPal.
  * **iOS and Android:** Apple and Google in-app purchase through RevenueCat.
  * All of them grant the same `premium` entitlement on the user's account, so **one purchase unlocks every platform**.
* **Region:** `ca-central-1` (Montreal) keeps user data in Canada.

---

## 1. AWS account (one time)

1. In your existing AWS account, go to **AWS Organizations → Create organization**, then **Add account → Create** `citizenship-prod`, using its own email (e.g. `you+citizenship@gmail.com`).
2. Turn on **IAM Identity Center** and give yourself *AdministratorAccess* to `citizenship-prod`.
3. On your computer, run `aws configure sso` and name the profile `citizenship-prod`.
4. In the new account, add an **AWS Budgets** alert (e.g. $20/month).
5. Bootstrap CDK once:
   ```bash
   npx cdk bootstrap aws://<ACCOUNT_ID>/ca-central-1 --profile citizenship-prod
   ```

Add a `citizenship-dev` account later, once you have paying users. The same code deploys there with `--profile citizenship-dev`.

## 2. Deploy the backend

```bash
cd infra && npm install
AWS_PROFILE=citizenship-prod npm run deploy      # writes ../cdk-outputs.json
```

## 3. Deploy the web app and admin panel

```bash
cd app && npm install && npx expo install --fix && cd ..
node scripts/deploy-frontends.mjs --profile citizenship-prod
```

## 4. Make yourself an admin and load the content

Admins sign in through their **own user pool with two-factor required** (an authenticator app). There is no sign-up on the admin page.

1. Run `node scripts/make-admin.mjs you@example.com --profile citizenship-prod`. Cognito emails a temporary password.
2. Open the **Admin URL**, sign in with it, choose a new password (12+ characters), and scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy).
3. Each sign-in then asks for the 6-digit code. Admin sessions last at most 12 hours.
4. Go to **Import**, upload `content/dist/seed.json`, then click **Publish content**.

## 5. Payments

Put the real values into the **PaymentSecrets** secret in Secrets Manager (its ARN is in the outputs). Start with test/sandbox keys.

| Key | Where to get it |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Webhooks → add endpoint `<ApiUrl>/pay/stripe/webhook`, events `checkout.session.completed`, `charge.refunded` |
| `PAYPAL_CLIENT_ID` / `PAYPAL_SECRET` / `PAYPAL_ENV` | developer.paypal.com → Apps & Credentials (`sandbox` then `live`) |
| `REVENUECAT_WEBHOOK_AUTH` | Any long random string. Paste the same value in RevenueCat → Integrations → Webhooks → Authorization header, URL `<ApiUrl>/pay/revenuecat/webhook` |

**Prices, sales and discount codes are set in Admin → Pricing.** The server calculates every Stripe and PayPal amount from those settings, so there's nothing to keep in sync. A live sale shows as a banner on the app's home screen.

**"✨ Write with AI"** (Admin → Pricing) uses Amazon Bedrock with **Claude Haiku 5.5** through cross-region inference. Open Bedrock console (ca-central-1) → **Model catalog** → *Claude Haiku 5.5*, accept access if asked, and copy its **Inference profile ID**. Then deploy with `npm run deploy -- -c bedrockModel=<that ID>`. Only the admin's brief and prices are sent to the model, never user data.

If the coach says "not available" or Write with AI shows `AccessDeniedException … is not available for this account`, the account has not accepted the model's agreement yet: Bedrock console (ca-central-1) → Model catalog → Claude Haiku 5.5 → request access (first Anthropic model: short use-case form). No redeploy needed. To read the server errors, tail the stack's own log group (not `/aws/lambda/…`):

```
LG=$(aws logs describe-log-groups --log-group-name-prefix CitizenshipApp-ApiLogs --query "logGroups[0].logGroupName" --output text --profile citizenship-prod --region ca-central-1)
aws logs tail "$LG" --since 3h --filter-pattern '?bedrock ?Bedrock ?ERROR' --profile citizenship-prod --region ca-central-1
```

**Mobile in-app purchase:**
1. Premium lasts **12 months** and does not renew automatically. Create product `premium_12m`:
   * App Store Connect: a **Non-Renewing Subscription**.
   * Google Play Console: a one-time **consumable** in-app product (so it can be bought again after a year).
2. In RevenueCat, attach it to an entitlement named **`premium`** inside the *current* offering. The server is the source of truth: the RevenueCat webhook grants 12 months, and the app reads Premium from `/me`.
3. Put the RevenueCat public SDK keys in `app/.env` (`EXPO_PUBLIC_RC_IOS_KEY`, `EXPO_PUBLIC_RC_ANDROID_KEY`).

**Premium rules (server-side):**
* 12 months from purchase. Buying again within 30 days of the end date adds 12 months to the current end date. Each payment counts once, even if a webhook is retried.
* Up to **3 devices** at a time. Each install or browser sends a random `x-device-id`. A 4th device is asked to remove one (Settings → Manage devices). Devices unused for 30 days drop off.
* Accounts that add 8+ devices or remove 6+ devices in 30 days appear under **Admin → Dashboard → Possible account sharing**. Open the user to reset their devices.

## 6. Build the mobile apps

```bash
cd app
npx eas build --platform ios       # needs an Apple Developer account ($99/yr)
npx eas build --platform android   # needs a Google Play developer account ($25 once)
```

Purchases need a dev build, not Expo Go.

---

## Running locally

```bash
cd app && npm install && npx expo install --fix
npx expo start --web     # or press i / a for simulators
```

Without `app/.env` the app runs in **demo mode**: it's fully offline, uses the bundled free tests, and has payments and sign-in turned off. That's handy for UI work.

## Editing content

* **Day to day:** use the admin panel. You can edit questions in EN, FR and UK, mark the correct answer, set the chapter, mark questions as draft or published, edit lessons, set which questions make up the 3 free tests, and export or import JSON. Click **Publish** when you're done.
* **In bulk:** edit `content/source/*.mjs`, run `node content/build.mjs`, then import `content/dist/seed.json`.
* The question bank is growing toward 700–800 questions. See `content/source/`.

## Compliance notes (read before launch)

* **Copyright:** *Discover Canada* is © Crown (IRCC). Reproducing it **commercially** needs written permission. This project ships **original** study notes and questions based on the guide's facts, and links to the free official guide. Don't paste guide text into lessons. Also don't use the Canada wordmark or Government of Canada symbols.
* **Disclaimer:** the app states that it is not affiliated with the Government of Canada (keep this for store review).
* **App Store / Google Play:** account deletion is built in (Settings → Delete account), as is restoring purchases. Mobile builds never show Stripe or PayPal.
* **Privacy policy:** you need a privacy policy URL for both stores. The app collects email, progress and purchase records.

## Cost estimate (launch)

Lambda, API Gateway, DynamoDB on-demand, S3 and CloudFront together cost about **$1–5/month** at low volume. Cognito is free up to 10k monthly active users. Payment fees:
* Stripe: 2.9% + $0.30
* PayPal: about 2.9% + fixed fee
* Apple and Google: 15% under their small-business programs

## Landing page

`landing/build.mjs` generates a static bilingual landing page into `app/public/landing/` (English at `/`, French at `/fr/`), plus `robots.txt` and `sitemap.xml`. `deploy-frontends.mjs` runs it automatically with the live URLs. The CloudFront function in `infra/lib/stack.ts` shows the landing page at `/` to new visitors and search engines; anyone who has opened the app (cookie `app=1`, set by the app) goes straight to the app. The price and any sale banner come live from `/pricing` (Admin → Pricing). Social images: `python3 landing/og.py`.

## Custom domain (truenorthpass.ca)

The domain is set in `infra/cdk.json` → `context.domain`. With it, one deploy (`npm run deploy`, which deploys both stacks) sets up:

| Address | What |
|---|---|
| `truenorthpass.ca`, `www.` | Website and web app |
| `admin.` | Admin panel |
| `api.` | API |
| `auth.` / `adminauth.` | Sign-in pages (app / admin) |

A wildcard certificate is created in us-east-1 (stack `CitizenshipCerts`, required by CloudFront and Cognito) and one for `api.` in ca-central-1, both validated through Route 53. The old cloudfront.net addresses keep working. The domain must already be registered in Route 53 in this account (with its hosted zone) and, for .ca, the CIRA registrant agreement accepted.

Email: the domain is verified in Amazon SES (created in the SES console, DKIM records published to Route 53); the stack adds DMARC, SPF and MX (ImprovMX forwarding) records. To send sign-up emails from `no-reply@truenorthpass.ca` instead of Cognito's default sender, first request SES production access (SES console → Account dashboard), then switch the user pool's email to SES.

After switching, update the redirect URI in Google and Facebook to the new `SocialRedirectUri` output, and the Stripe webhook can stay on the execute-api URL (it still works).

## Privacy policy, terms, data deletion

`landing/legal.mjs` writes the privacy policy, terms of use (with the refund policy) and data-deletion instructions in English and French: `/privacy/`, `/terms/`, `/data-deletion/`, `/fr/confidentialite/`, `/fr/conditions/`, `/fr/suppression-des-donnees/`. Fill in **`landing/legal.config.json`** (operator name, contact email, province whose law applies, refund days); the pages are published only once those are set, and then linked from the website footers and the app's Settings. Use these URLs for Stripe, Google, Facebook and the app stores. Update the privacy policy whenever the app starts collecting something new.

## Sign in with Google and Facebook

The sign-in page (Cognito managed login) shows **Continue with Google** and **Continue with Facebook** once they are set up. Whatever button people use, they get **one account per email**: a pre sign-up trigger links Google/Facebook to the email account (creating it if needed), so Premium and progress follow the person.

1. Deploy once and copy the **SocialRedirectUri** output (`https://citizenship-<account>.auth.ca-central-1.amazoncognito.com/oauth2/idpresponse`).
2. **Google** — console.cloud.google.com → new project → *Google Auth Platform*: app name, support email, logo, privacy policy URL, authorized domain `amazoncognito.com` (and later your own domain). *Clients* → *Create client* → Web application → Authorized redirect URI = SocialRedirectUri. Keep the client ID and secret. Scopes: openid, email, profile (no Google review needed). Publish the app (In production).
3. **Facebook** — developers.facebook.com → *Create app* → use case *Authenticate and request data from users with Facebook Login*. Add permission **email**. *Facebook Login → Settings* → Valid OAuth Redirect URIs = SocialRedirectUri. *App settings → Basic*: privacy policy URL, data deletion instructions URL, category, icon. Keep the App ID and App secret. Switch the app to **Live** (Meta may ask for business verification).
4. Store the secrets: `aws secretsmanager create-secret --name citizenship/social --secret-string '{"GOOGLE_CLIENT_SECRET":"…","FACEBOOK_APP_SECRET":"…"}'` (use `put-secret-value` to change them later).
5. Deploy with the IDs: `npm run deploy -- -c googleClientId=<id>.apps.googleusercontent.com -c facebookAppId=<app id>` (either one alone works too). Keep passing them on later deploys, or put them in `infra/cdk.json` → `context`.

Note: until the app has its own domain, Google and Facebook show "amazoncognito.com" on their consent screens. A custom Cognito domain (e.g. `auth.yourdomain.ca`) fixes that.

## "How Canadian are you?" quiz

A free, shareable 10-question quiz at `/how-canadian/` (French: `/fr/quiz-canadien/`): 5 random questions from the free study-guide set and 5 from **`content/source/fun.mjs`** (50 bilingual fun questions, used only here). Each score has its own page (`/how-canadian/7/`) with its own share image, so a result shared on Facebook shows the score and title. Pages are generated by `landing/build.mjs` (via `landing/quiz.mjs`); share images by `python3 landing/og-quiz.py` (laid out in HTML, captured with headless Chrome). The CloudFront function routes these paths.

## Promotion: launch offer, free trial, channels

All three are set in **Admin → Pricing → Promotion** and **Admin → Channels**, with no redeploy needed.

- **Launch offer on the quiz.** Create a discount code (e.g. `QUIZ30`, 30%, with an expiry and max uses), then enter it as the quiz launch offer. The fun-quiz result shows it with a button to `/premium?code=QUIZ30`, where the code is applied automatically. It disappears by itself when the code expires, runs out or is switched off. 100% codes are never advertised.
- **Free trial.** `trialDays` (default 7, 0 = off). One per account and per email (`TRIALEMAIL` keeps a SHA-256 of the email after account deletion). A trial never blocks buying; buying during a trial starts the 12 months that day. Route: `POST /me/trial`.
- **Channels.** Any link with `?src=name` (or `utm_source`) is remembered in the browser (first visit wins) and saved on the account at sign-up. Sign-ups, trials, purchases, revenue and free-code grants are counted per channel in `pk=STATS`. Shared quiz results carry `?src=wa-share`, `fb-share`, `tg-share`, `x-share`, `link-share` or `app-share`. Admin → Channels has a link maker.

## Study features (Nov 2026)

- **Story cards** — `content/source/stories.mjs`: 2–3 sentences of history per question (EN + FR from both guides), linked to a lesson. Free tests give instant feedback; a wrong answer opens its story. Free users get *N* stories per test, set in Admin → Pricing → Free tier (`freeStories`, default 4; -1 = all). Stories can also be edited per question in Admin → Questions.
- **Who's who** — `content/source/officials.mjs` seeds the office-holders (Sovereign, Governor General, PM, party leaders, each province's Premier and Lieutenant Governor/Commissioner). Edit in Admin → Who's who after elections or appointments, then **Publish**. Re-imports don't overwrite your edits unless "Replace all content" is ticked.
- **Onboarding** (language → province → test date/reminder), **question of the day** with a streak (on the device, free), **readiness vs the 75% pass line**, **Study this next**, **Smart test** (70% weakest chapters), **free 6-question chapter quizzes**, **Premium flashcards** (glossary + missed questions, Leitner boxes), glossary topic filter and read-aloud.
- **AI study coach** — `POST /coach` (sign-in required). Answers only from published lessons, glossary and the question being reviewed, in the user's language, with the Bedrock model in `BEDROCK_MODEL_ID`. Free accounts: 3 questions total; Premium: 50/day. Usage per day is in Admin → Dashboard.
- **Bilingual question batches** — `content/source/bi/*.mjs`: each item holds the English (Discover Canada) and French (Découvrir le Canada) versions side by side.
