# CI/CD (GitHub Actions)

| Workflow | When | What |
|---|---|---|
| `.github/workflows/ci.yml` | Pull requests, pushes to other branches | Type checks (app, backend, infra), unit tests (backend, content), docs check, security (gitleaks, npm audit, cdk-nag), generated files up to date, web build, website browser check. No AWS access |
| `.github/workflows/deploy.yml` | Push to `main`, or run by hand | All of `ci.yml` → **dev** deploy → log retention sweep → publish repo content to dev → smoke test → **prod change set** |
| `.github/workflows/deploy-prod.yml` | Run by hand only (commit id + `deploy`) | `verify` (the commit is the head of `main` and its Deploy run passed) → `prod` (deploy, log retention sweep, smoke test; no repository write access) → `release` (GitHub Release; the only job with `contents: write`) |

To release: open the latest **Deploy** run (Actions), read the production change set on its summary page, then
Actions → **Deploy prod** → Run workflow → enter the commit id you reviewed (7+ characters) and `deploy`; or
`gh workflow run "Deploy prod" --ref main -f sha=<sha> -f confirm=deploy`. If `main` has moved on or that commit's Deploy run did not
pass, the run stops before touching AWS. Without that, production stays on the previous version.

Why manual: GitHub's *required reviewers* need a paid plan for private repositories. On GitHub Team, add yourself as
a required reviewer of `production` and the manual step can become an approval inside the Deploy run.

**Pushing is serialized.** GitHub runs one deploy at a time (`concurrency: deploy` in both workflows). On top of that,
`.githooks/pre-push` runs `scripts/push-guard.sh`: a push to `main` is refused while a dev stack is changing or while the
last pushed commit isn't live on dev yet (each deploy publishes `/version.json` with its commit). Enable the hook once
per clone: `git config core.hooksPath .githooks`. Local `npm run deploy:*` / `ci:*` refuse to start while that
environment is mid-deploy.

**Website browser check** (`ci.yml` job `site-check`, limit 5 minutes, about 1 minute in practice). `scripts/site-check.mjs` serves the
built site (`app/public`) on 127.0.0.1 and opens every page under `landing/` (English and French) in headless Chrome. It fails when a page
scrolls sideways at 390, 768, 1280 or 1920 px, when a page requests a host other than `truenorthpass.ca` or a payment provider
(Stripe, PayPal; all other requests are blocked), or when a share page (`passed/`, `fr/reussi/`, `how-canadian/`, `fr/quiz-canadien/`)
lacks `og:title`, `og:description` or a JPEG `og:image` under 300 KB. Once `landing/legal.config.json` is filled in and the
legal pages are built, every public page must link to the privacy, terms and data-deletion pages in its own language.
`scripts/test/site-check.test.mjs` breaks a tiny site on purpose (an external script, a wide element, bad share tags,
a missing legal link) and expects the check to fail; the CI job runs it too. Locally:
`node landing/build.mjs https://truenorthpass.ca https://api.truenorthpass.ca && node scripts/site-check.mjs` (needs Chrome or Edge;
set `CHROME_PATH` if it is elsewhere). It only reads local files. `scripts/browser-check.mjs` is the separate harness for guest journeys on dev.
`sh scripts/deploy-status.sh dev|prod` shows whether a deploy is running or failed, from AWS (no GitHub access needed).

Git hooks (`.githooks/`): **pre-commit** runs `scripts/secret-scan.sh --staged`; **pre-push** to `main` runs the unit
tests, rebuilds the generated files and refuses the push if they differ from what is committed (same test as CI),
runs `scripts/check-docs.mjs --push`, then `scripts/push-guard.sh`. Kiro agents also run `scripts/agent-checks.sh`
when they end a turn. Watch runs with `gh run list` / `gh run watch <id>` / `gh run view <id> --log-failed`.

**After each deploy** the run's summary page shows what went out: commits and areas changed since the previous deploy of
that environment (from its `/version.json`), links to the site, admin and API, and the smoke test result
(`scripts/deploy-summary.mjs`). Each successful production deploy also creates a GitHub Release
(`prod-YYYY-MM-DD-HHMM-<sha>`) with the same notes: the history of what was live when, and the commit to roll back to.

`scripts/smoke.sh <web> <api>` checks the website, free content, pricing API, that `/me` needs sign-in, and that an
unsigned Stripe webhook is rejected.

## AWS access (OIDC, no stored keys)

`infra/lib/ci.ts` (stack `CitizenshipCi`) creates in each account a GitHub OIDC provider and:

| Role | Account | GitHub environment | Can |
|---|---|---|---|
| `citizenship-github-deploy` | dev | `dev` | Assume the CDK bootstrap roles, upload site files, invalidate CloudFront, read stacks, set log retention, invoke the API function (content publish) |
| `citizenship-github-plan` | prod | `production-plan` | Read-only: CDK lookup role, read stack templates (for `cdk diff`) |
| `citizenship-github-deploy` | prod | `production` | Same as dev's, without the content publish |

Only jobs of `hitechparadigm/citizenship-app` running in the named GitHub environment can assume a role. The trust
policy accepts only the immutable-ID form of the subject (`owner@<id>/name@<id>`), so a renamed or recreated repository
can't impersonate this one. The roles may assume only CDK's bootstrap roles (`cdk-hnb659fds-{deploy,file-publishing,lookup}-role-<account>-*`).
These two limits take effect after a person runs `npm run ci:dev` and `npm run ci:prod`.
The pipeline cannot change these roles: a person deploys them, once per account: `cd infra && npm run ci:dev` / `npm run ci:prod`.

**Supply chain.** Every workflow installs with `npm ci --ignore-scripts` and checks out with `persist-credentials: false`, so
dependencies can't run code or read a token on a runner that holds AWS credentials. Actions are pinned to commit SHAs;
Dependabot proposes updates weekly. The docs check runs in CI on every push as well as in the pre-push hook.
## One-time GitHub setup (repository Settings → Environments)

- `dev`: Deployment branches → `main`.
- `production-plan`: Deployment branches → `main`.
- `production`: Deployment branches → *Selected branches and tags* → `main` (required reviewers too, if your plan has them).

## Content

Dev gets `content/dist/seed.json` imported and published on every deploy. Production content is published by a person
after checking dev: `node scripts/publish-content.mjs --env prod` (same code path as Admin → Import → Publish; repo
lessons and questions overwrite Admin edits, Who's who is kept), or in prod's Admin.
