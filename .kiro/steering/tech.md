---
inclusion: always
---

# Tech stack and constraints

## Stack
- **App:** Expo SDK 54, Expo Router, React Native + react-native-web, TypeScript, react-native-svg, @expo/vector-icons (Ionicons).
  State in one React context (`app/src/store.tsx`). Storage: AsyncStorage / localStorage. No Redux, no CSS framework.
- **Backend:** one AWS Lambda (Node, TypeScript) behind API Gateway HTTP API. Hand-written router (`backend/src/index.ts`),
  no Express. Payments via plain `fetch` (no Stripe/PayPal SDKs).
- **Data:** DynamoDB single table (on-demand, point-in-time recovery). S3 for content bundles (`free.json`, `full.json`).
- **Auth:** Cognito. App pool (email; Google/Facebook optional, linked by email via the pre-sign-up trigger) and a
  separate **admin pool with required TOTP** and 12-hour sessions. JWT authorizers on API routes.
- **Hosting:** CloudFront + S3 (web app, website, admin), CloudFront Function for routing, security headers policy.
  Route 53 for truenorthpass.ca; ACM certificates (us-east-1 for CloudFront via `CertStack`, ca-central-1 for `api.`).
- **AI coach:** Amazon Bedrock (Claude Haiku, Canadian inference profile). Currently waiting on model access.
- **Payments:** Stripe Checkout (cards), PayPal Orders v2, RevenueCat for Apple/Google in-app purchases.
- **Infra as code:** AWS CDK (TypeScript), stacks `CitizenshipApp` (ca-central-1) and `CitizenshipCerts` (us-east-1).
- **Website:** Node scripts generate static HTML (`landing/build.mjs`); OG images rendered with headless Chrome (Python).
  Fonts self-hosted (Archivo Black, DM Sans; OFL) under `app/public/landing/fonts/`.

## Region and data residency
Everything stateful is in **ca-central-1**. Do not add services or vendors that store user data outside Canada without
updating the privacy policy (`landing/legal.mjs`) and `docs/security.md`.

## Constraints
- No analytics, ad, tracking or third-party scripts/fonts on the website or app.
- Server decides price, discount, Premium, trial, devices (`backend/src/lib/pricing.ts`, `entitlements.ts`, `devices.ts`).
- Keep the Lambda dependency-free beyond the AWS SDK v3 clients already used.
- CDK deploys require human approval (never `--require-approval never`).
- Brand colours and fonts come from `app/src/brand.json` (shared by app theme, website build, OG scripts, admin theme).

## Conventions
- TypeScript strict; small functions; comments explain *why*.
- Strings: never hard-code user-facing text in components — add EN and FR keys to `app/src/i18n.ts`.
- Dates in ISO 8601 UTC on the server; format for display with `fr-CA` / `en-CA`.
- Money: CAD, computed on the server, rounded to cents.
