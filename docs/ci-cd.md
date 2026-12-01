# CI/CD (GitHub Actions)

| Workflow | When | What |
|---|---|---|
| `.github/workflows/ci.yml` | Pull requests, pushes to other branches | Type checks (app, backend, infra), unit tests (backend, content), docs check, security (gitleaks, npm audit, cdk-nag), generated files up to date, web build. No AWS access |
| `.github/workflows/deploy.yml` | Push to `main`, or run by hand | All of `ci.yml` → **dev** deploy → log retention sweep → publish repo content to dev → smoke test → **prod change set** |
| `.github/workflows/deploy-prod.yml` | Run by hand only (type `deploy`) | **prod** deploy of the current `main` → log retention sweep → smoke test |

To release: open the latest **Deploy** run (Actions), read the production change set on its summary page, then
Actions → **Deploy prod** → Run workflow → type `deploy`. Without that, production stays on the previous version.

Why manual: GitHub's *required reviewers* need a paid plan for private repositories. On GitHub Team, add yourself as
a required reviewer of `production` and the manual step can become an approval inside the Deploy run.

**Pushing is serialized.** GitHub runs one deploy at a time (`concurrency: deploy` in both workflows). On top of that,
`.githooks/pre-push` runs `scripts/push-guard.sh`: a push to `main` is refused while a dev stack is changing or while the
last pushed commit isn't live on dev yet (each deploy publishes `/version.json` with its commit). Enable the hook once
per clone: `git config core.hooksPath .githooks`. Local `npm run deploy:*` / `ci:*` refuse to start while that
environment is mid-deploy.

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

Only jobs of `hitechparadigm/citizenship-app` running in the named GitHub environment can assume a role. GitHub's token
names the repo as `owner/name` or, with immutable IDs, `owner@28654806/name@1467845302`; both are accepted.
The pipeline cannot change these roles: a person deploys them, once per account: `cd infra && npm run ci:dev` / `npm run ci:prod`.

## One-time GitHub setup (repository Settings → Environments)

- `dev`: Deployment branches → `main`.
- `production-plan`: Deployment branches → `main`.
- `production`: Deployment branches → *Selected branches and tags* → `main` (required reviewers too, if your plan has them).

## Content

Dev gets `content/dist/seed.json` imported and published on every deploy. Production content is published by a person
after checking dev: `node scripts/publish-content.mjs --env prod` (same code path as Admin → Import → Publish; repo
lessons and questions overwrite Admin edits, Who's who is kept), or in prod's Admin.
