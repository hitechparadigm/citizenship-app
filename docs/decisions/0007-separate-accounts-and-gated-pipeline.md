# ADR 0007: Dev and prod in separate accounts; GitHub Actions deploys, a person approves prod
Status: accepted (2026)
## Context
Deploys ran from a laptop, production fell behind the repo, and test Stripe keys sat in the production account.
## Decision
- Dev (188951391682) and prod (318073674129) are separate AWS accounts; the management account runs nothing.
- GitHub Actions deploys with OIDC roles (`infra/lib/ci.ts`); no AWS keys are stored in GitHub.
- Every push to `main`: checks → dev deploy → smoke test → prod `cdk diff` (read-only role).
- Prod deploys only when a person starts the **Deploy prod** workflow after reading that diff (required reviewers need
  a paid GitHub plan for private repos; this is the free equivalent). The `production` environment accepts `main` only.
- CI passes `--require-approval never` because the approval is the person starting the run, after the diff was shown.
  People and agents running CDK locally still never pass it.
## Consequences
- Production only changes through a reviewed, approved run, and always matches `main`.
- A broken commit stops at dev or at the approval step.
- The deploy roles are created once per account by a person (`npm run ci:<env>`), not by the pipeline.
