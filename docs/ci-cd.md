# CI/CD (GitHub Actions)

| Workflow | When | What |
|---|---|---|
| `.github/workflows/ci.yml` | Pull requests, pushes to other branches | Type checks (app, backend, infra), generated files up to date, web build. No AWS access |
| `.github/workflows/deploy.yml` | Push to `main`, or run by hand | Checks → **dev** deploy → smoke test → **prod change set** → *approval* → **prod** deploy → smoke test |

The prod change set is in the run's summary page. Read it, then approve the waiting **Deploy prod** job
(Actions → the run → Review deployments). Reject it to stop. Production then stays on the previous version.

`scripts/smoke.sh <web> <api>` checks the website, free content, pricing API, that `/me` needs sign-in, and that an
unsigned Stripe webhook is rejected.

## AWS access (OIDC, no stored keys)

`infra/lib/ci.ts` (stack `CitizenshipCi`) creates in each account a GitHub OIDC provider and:

| Role | Account | GitHub environment | Can |
|---|---|---|---|
| `citizenship-github-deploy` | dev | `dev` | Assume the CDK bootstrap roles, upload site files, invalidate CloudFront |
| `citizenship-github-plan` | prod | `production-plan` | Read-only: CDK lookup role, read stack templates (for `cdk diff`) |
| `citizenship-github-deploy` | prod | `production` | Same as dev's deploy role, in prod |

Only jobs of `hitechparadigm/citizenship-app` running in the named GitHub environment can assume a role.
The pipeline cannot change these roles: a person deploys them, once per account: `cd infra && npm run ci:dev` / `npm run ci:prod`.

## One-time GitHub setup (repository Settings → Environments)

- `dev`: no rules.
- `production-plan`: no rules.
- `production`: **Required reviewers** → add yourself. Deployment branches → *Selected branches* → `main`.

## Content

Content is not deployed by the pipeline yet: import and publish `content/dist/seed.json` in dev's Admin, check it, then
in prod's Admin (`docs/operations.md`).
