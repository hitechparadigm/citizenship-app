# Roadmap

Status as of November 2026. Specs for shipped features are in `.kiro/specs/`. Create a new spec folder before starting
any item below.

## Before public launch
- [ ] Legal pages: fill `landing/legal.config.json` (operator, contact email, province, refund period), rebuild, deploy.
- [ ] Stripe live mode (restricted key) and SES production access.
- [ ] Google and Facebook sign-in (OAuth apps + `citizenship/social` secret).
- [ ] End-to-end test with a new account: quiz → offer → sign-up → trial → purchase; check Admin → Channels.

## Next
- [x] **AI coach:** Anthropic API behind the same route (lib/llm.ts), whole guide sent with prompt caching, answers in the
  learner's language, "Explain my mistakes" after a test. Owner step: add `ANTHROPIC_API_KEY` to the PaymentSecrets secret.
- [ ] **Test day and oath guide:** what to bring, what happens, the oath text — bilingual, from official IRCC pages.
- [ ] **Premium audio per chapter:** Amazon Polly (fr-CA Liam/Gabrielle, en-CA voices) narrating our own lessons; cached MP3s in S3.
- [ ] **Exact coupon counts:** atomic `ADD` on coupon uses instead of read-modify-write (rare over-use under load).
- [ ] **Raise API throttling** to ~200 req/s per route before large campaigns.
- [ ] Full accessibility pass (screen readers, 200% zoom, contrast in both themes).
- [ ] Automated tests: pricing/entitlement unit tests, a Playwright smoke test of the website and quiz.

## Later
- [ ] iOS and Android store releases (RevenueCat products, store listings).
- [ ] Expo SDK upgrade (current: 54).
- [ ] Ukrainian interface (strings partly exist in `app/src/i18n.ts`, disabled).
- [ ] Province-specific study pages for search.
