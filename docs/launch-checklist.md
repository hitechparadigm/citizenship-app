# Launch checklist (owner actions)
Things only the owner can do. Everything else is done and checked by the pipeline. Tick an item here when it is done.
## Before "deploy prod"
- [ ] **CI roles:** `cd infra && npm run ci:dev` then `npm run ci:prod` (SSO login first). This applies the narrower trust policy in `infra/lib/ci.ts`.
- [ ] **Anthropic key in prod:** `sh scripts/set-secret.sh ANTHROPIC_API_KEY prod`. Set a monthly spend limit in the Anthropic console (AWS Budgets does not cover it).
- [ ] **Stripe live mode:** `sh scripts/set-secret.sh STRIPE_SECRET_KEY prod` (restricted `rk_live`/`sk_live` key) and the live webhook secret. The card button stays hidden in prod until live keys are set; prod refuses test keys and `livemode:false` events.
- [ ] **Legal pages:** fill `landing/legal.config.json` (operator, contactEmail, province, refund period), commit.
- [ ] **Lambda concurrency:** both accounts allow 10 concurrent executions. Open a support case in the console (Service Quotas → Lambda) for 100+ in prod before any campaign.
- [ ] **Alert email:** confirm the SNS subscription email in each account (once).
## Deploy
- [ ] Read the production change set on the latest **Deploy** run's summary.
- [ ] `gh workflow run "Deploy prod" --ref main -f sha=<sha> -f confirm=deploy`
- [ ] `node scripts/publish-content.mjs --env prod` (prod still has the old 18-lesson content).
- [ ] `sh scripts/smoke.sh https://truenorthpass.ca https://api.truenorthpass.ca`
- [ ] End-to-end with a new account: quiz → sign-up → trial → purchase; ask the coach in English and French; check Admin → Channels.
## Soon after
- [ ] Sign in with Apple before an iOS release (Apple requires it when other social logins exist).
- [ ] Re-bootstrap CDK with a scoped `cfn-exec-role` policy; scope the plan role.
- [ ] GitHub: a paid plan (branch protection, required reviewers on `production`); review collaborators (`v0909`).
- [ ] SES production access and Cognito email through SES (Cognito's own sender allows about 50 a day).
- [ ] Check office-holders in `content/source/officials.mjs` (BC premier and Governor General entries are doubtful).
- [ ] AWS WAF on CloudFront and the API before larger campaigns.
- [ ] Run `node scripts/coach-eval.mjs --env dev` after any prompt, model or lesson change (pass rate ≥ 90%).
