# Architecture

True North Pass is a serverless app on AWS in **ca-central-1 (Montreal)**. One Expo codebase serves the web app and the
iOS/Android apps; a static website generator serves the marketing site, fun quiz and share pages from the same domain.

Diagrams are Mermaid (they render on GitHub, in Kiro and in most Markdown editors).

## 1. System context

```mermaid
flowchart LR
  user(["Learner<br/>phone / computer"])
  admin(["Admin<br/>browser + authenticator app"])
  friend(["Friend<br/>opens a shared link"])

  subgraph TNP["True North Pass (AWS ca-central-1)"]
    site["Website<br/>truenorthpass.ca"]
    app["Study app<br/>web, iOS, Android"]
    api["API<br/>api.truenorthpass.ca"]
    adm["Admin panel<br/>admin.truenorthpass.ca"]
  end

  stripe["Stripe Checkout"]
  paypal["PayPal"]
  rc["RevenueCat<br/>Apple / Google IAP"]
  bedrock["Anthropic API or Amazon Bedrock<br/>AI study coach"]
  social["Facebook, WhatsApp,<br/>Telegram, X"]

  user --> site --> app
  user --> app
  app <--> api
  admin --> adm <--> api
  app -- "pay" --> stripe & paypal
  stripe -- "webhook" --> api
  paypal -- "capture" --> api
  rc -- "webhook" --> api
  api --> bedrock
  site -- "share result" --> social --> friend --> site
```

## 2. AWS deployment

```mermaid
flowchart TB
  subgraph Edge["CloudFront (global edge)"]
    webDist["WebDist<br/>truenorthpass.ca, www"]
    admDist["AdminDist<br/>admin.truenorthpass.ca"]
    fn["CloudFront Function<br/>SpaRewrite: routes / and clean URLs"]
    hdr["Response headers policy<br/>HSTS, nosniff, DENY frames, CSP frame-ancestors"]
  end

  subgraph CA["AWS ca-central-1 (Montreal)"]
    webB[("S3 WebBucket<br/>app + website + fonts")]
    admB[("S3 AdminBucket")]
    conB[("S3 ContentBucket<br/>free.json, full.json")]
    apigw["API Gateway HTTP API<br/>api.truenorthpass.ca<br/>50 req/s per route"]
    lambda["Lambda 'Api'<br/>Node 24 ARM64, 512 MB, 20 s"]
    ddb[("DynamoDB single table<br/>on-demand + PITR")]
    sm["Secrets Manager<br/>PaymentSecrets, citizenship/social"]
    up["Cognito app pool<br/>auth.truenorthpass.ca"]
    ap["Cognito admin pool<br/>TOTP required, 12 h<br/>adminauth.truenorthpass.ca"]
    pre["Lambda PreSignUp<br/>link social to email"]
    br["Bedrock (Canada inference profile)<br/>fallback when no Anthropic key"]
    bud["AWS Budgets alert"]
    mon["CloudWatch alarms → SNS email<br/>API access log, 30-day logs"]
    sec["Access Analyzer, GuardDuty<br/>(CitizenshipBaseline)"]
  end

  subgraph US["us-east-1"]
    cert["ACM certificate<br/>for CloudFront (CertStack)"]
  end

  r53["Route 53 zone truenorthpass.ca<br/>A/AAAA, DKIM, SPF, DMARC, MX→ImprovMX"]

  r53 --> webDist & admDist & apigw
  webDist --- fn & hdr
  webDist --> webB
  webDist -- "/free.json" --> conB
  admDist --> admB
  apigw -- "JWT authorizer" --> up
  apigw -- "admin authorizer" --> ap
  apigw --> lambda
  lambda --> ddb & conB & sm & br
  lambda -.-> mon
  up --> pre
  cert -.-> webDist & admDist
```

This is one environment. Dev (`dev.truenorthpass.ca`) and prod run the same stacks in separate AWS accounts; dev's
Route 53 zone is delegated from prod's. GitHub Actions deploys both through OIDC roles (`CitizenshipCi`). See
[environments.md](environments.md) and [ci-cd.md](ci-cd.md).

## 3. How a URL is served (CloudFront Function)

```mermaid
flowchart TD
  r["Request to truenorthpass.ca"] --> root{"Path is / ?"}
  root -- yes --> c{"cookie app=1<br/>or ?app=1 ?"}
  c -- yes --> appIdx["/index.html (study app)"]
  c -- no --> land["/landing/index.html (website)"]
  root -- no --> fr{"/fr or /en ?"}
  fr -- yes --> landL["/landing/fr/ or /landing/"]
  fr -- no --> known{"practice-questions, legal pages,<br/>how-canadian(/N), passed(/N) ?"}
  known -- yes --> page["/landing/&lt;path&gt;/index.html"]
  known -- no --> ext{"Has a file extension?"}
  ext -- yes --> file["Serve the file as is<br/>(fonts, images, JS)"]
  ext -- no --> spa["/index.html<br/>(app route: /premium, /quiz, /signin…)"]
```

The `app=1` cookie is set only after a user finishes app onboarding, so visitors who only tried a test still see the
website at `/`.

## 4. Buying Premium on the web (Stripe)

```mermaid
sequenceDiagram
  autonumber
  participant U as User (app)
  participant API as API Lambda
  participant DB as DynamoDB
  participant S as Stripe
  U->>API: POST /pay/stripe/checkout {lang, code}
  API->>DB: getPricing → computeOffer(code)
  alt price is 0 (100% code)
    API->>DB: grantPremium(source=admin, ref=code-…)
    API-->>U: {granted: true}
  else
    API->>S: create Checkout Session (amount from server)
    API-->>U: {url}
    U->>S: pay with card
    S->>API: POST /pay/stripe/webhook (signed)
    API->>API: verify HMAC, 5-min tolerance
    API->>DB: PAYREF exists? (idempotency)
    API->>DB: ENT#premium (+365 days), PURCHASE#…, PURCHASES, PAYREF
    API->>DB: STATS src#channel ADD purchases, revenueCents
    S-->>U: redirect /purchase/success
    U->>API: GET /me → premium: true
  end
```

PayPal works the same way through `POST /pay/paypal/order` and `POST /pay/paypal/capture`. The capture is checked
against the stored order's amount and currency. Apple and Google purchases arrive through the RevenueCat webhook.

## 5. Free trial and channel attribution

```mermaid
sequenceDiagram
  autonumber
  participant V as Visitor
  participant W as Website
  participant A as App
  participant API as API
  participant DB as DynamoDB
  V->>W: opens /how-canadian/?src=telegram
  W->>W: localStorage tnp_src=telegram (first visit wins)
  V->>A: "Get 30% off" → /premium?code=QUIZ30&src=quiz
  A->>A: captureFromUrl, code applied automatically
  V->>A: Sign in (Cognito hosted UI)
  A->>API: GET /me?src=telegram
  API->>DB: first time: PROFILE{src}, USERS{src}, STATS src#telegram ADD signups
  API-->>A: me {trialDays: 7}
  V->>A: "Try Premium free for 7 days"
  A->>API: POST /me/trial
  API->>DB: trialUsed? (USER TRIAL, ENT#premium, TRIALEMAIL hash)
  API->>DB: ENT#premium(source=trial, +7 days), TRIAL, TRIALEMAIL, TRIALS, STATS ADD trials
  API-->>A: me {premium: true, trial: true}
```

## 6. Content publishing

```mermaid
flowchart LR
  src["content/source/*.mjs<br/>questions, lessons, stories,<br/>officials, FR, glossary"] -- "node content/build.mjs" --> seed["content/dist/seed.json"]
  src -- "node content/build.mjs" --> bundled["app/src/data/free.json<br/>(shipped in the app)"]
  seed -- "Admin → Import" --> ddb[("DynamoDB<br/>Q, LESSON, CHAPTER,<br/>GLOSSARY, FREETEST")]
  edit["Admin edits"] --> ddb
  ddb -- "Admin → Publish content" --> free["S3 free.json<br/>public, 5-min cache"]
  ddb -- "Admin → Publish content" --> full["S3 full.json<br/>Premium only, signed URL 10 min"]
  free -- "CloudFront /free.json" --> app["App (cached offline)"]
  full -- "GET /content/full" --> app
```

## 7. The share loop

```mermaid
flowchart LR
  q["Fun quiz<br/>/how-canadian/"] --> r["Result card + rank"]
  r -- "Facebook / WhatsApp / Telegram / X<br/>link carries ?src=fb-share…" --> post["Post with OG image<br/>og-quiz-en-7.jpg"]
  post --> f["Friend opens /how-canadian/7/"]
  f -- "'A friend scored 7/10…'" --> q
  r -- "launch offer bar" --> p["/premium?code=…"]
  r -- "free practice test" --> app["Study app"]
```

## 8. Key design choices

- **One Lambda, one table.** Low traffic and simple access patterns: one router keeps cold starts and code small.
  See [ADR 0001](decisions/0001-single-lambda-single-table.md).
- **Own discount codes, not Stripe's.** One system for card, PayPal and free grants. See [ADR 0002](decisions/0002-own-discount-codes.md).
- **12-month one-time Premium, 3 devices.** See [ADR 0003](decisions/0003-twelve-month-premium-three-devices.md).
- **Data in Canada, no third parties on the website.** See [ADR 0004](decisions/0004-data-in-canada-no-trackers.md).
- **Static website generated by Node scripts.** See [ADR 0005](decisions/0005-static-website-generator.md).
- **Separate admin user pool with required TOTP.** See [ADR 0006](decisions/0006-separate-admin-pool.md).
- **Dev and prod accounts; pipeline deploys, a person starts prod.** See [ADR 0007](decisions/0007-separate-accounts-and-gated-pipeline.md).
