# Roadmap

Status as of December 2026. Specs for shipped features are in `.kiro/specs/`. Create a new spec folder before starting
any item below.

## Before public launch
- [ ] Legal pages: fill `landing/legal.config.json` (operator, contact email, province, refund period), rebuild, deploy.
- [ ] Stripe live mode (restricted key) and SES production access.
- [ ] Google and Facebook sign-in (OAuth apps + `citizenship/social` secret).
- [ ] End-to-end test with a new account: quiz → offer → sign-up → trial → purchase; check Admin → Channels.

## Next
- [ ] **Agentic delivery:** run the guest tester agent against dev and let it file bugs (`docs/delivery.md`); create user and admin test accounts on dev
  (the owner decides whether an agent may hold the admin TOTP secret).
- [ ] **Trial AWS's AI-DLC workflow engine** (`awslabs/aidlc-workflows`, Kiro harness) on a branch with one real unit, issue #10, and keep its
  audit trail for the showcase. It adds about 30 files and changes Kiro's project CLI settings (it makes its own agent the default), so trial it before merging.
- [x] **AI coach:** Anthropic API behind the same route (lib/llm.ts), whole guide sent with prompt caching, answers in the
  learner's language, "Explain my mistakes" after a test. Owner step: `sh scripts/set-secret.sh ANTHROPIC_API_KEY prod`.
- [ ] **Test day and oath guide:** what to bring, what happens, the oath text — bilingual, from official IRCC pages.
- [ ] **Premium audio per chapter:** Amazon Polly (fr-CA Liam/Gabrielle, en-CA voices) narrating our own lessons; cached MP3s in S3.
- [x] **Exact coupon counts:** per-code atomic counters (`COUPONUSE`); free codes enforce `maxUses` strictly. A paid code can overshoot `maxUses` by the number of checkouts open at the same time, because refusing after payment would be worse.
- [ ] **Raise API throttling** to ~200 req/s per route before large campaigns.
- [ ] Full accessibility pass (screen readers, 200% zoom, contrast in both themes).
- [x] Unit tests for pricing and Stripe webhook signatures; content rules; all run in CI and before every push.
- [ ] More tests: entitlements and trial (stubbed `db.ts`), device limit, RevenueCat and PayPal handlers, a Playwright
  test of the website, quiz and purchase flow.
- [ ] **AWS WAF** on CloudFront and the API before larger campaigns (cdk-nag CFR2 is accepted until then).
- [ ] Cognito email through SES (Cognito's own sender allows about 50 emails a day) and SES production access.

## Later
- [ ] iOS and Android store releases (RevenueCat products, store listings).
- [ ] Expo SDK upgrade (current: 54).
- [ ] Ukrainian interface (strings partly exist in `app/src/i18n.ts`, disabled).
- [ ] Province-specific study pages for search.
