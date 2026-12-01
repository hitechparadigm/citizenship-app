---
inclusion: fileMatch
fileMatchPattern: [".github/workflows/**", "infra/**", "scripts/deploy*", "scripts/smoke.sh"]
---
# CI/CD rules

- **One deploy at a time, enforced.** A push to `main` goes through `.githooks/pre-push` → `scripts/push-guard.sh`,
  which refuses while a dev stack is changing or the last pushed commit isn't live on dev yet
  (`https://dev.truenorthpass.ca/version.json`). When it refuses: wait (`sleep 60`), re-check, push again. Never bypass
  with `--no-verify`. `TNP_PUSH_ANYWAY=1` is only for pushing a fix after the previous run *failed*.
- Local deploys (`npm run deploy:<env>`, `ci:<env>`) refuse to start while that environment's stacks are changing
  (npm `pre*` scripts). Don't run one while the pipeline is deploying the same environment.
- Batch commits: push once, when the work is ready, not after every commit. Each push is a full deploy.
- After a push, watch it the same way until dev is `OK`, then run `sh scripts/smoke.sh https://dev.truenorthpass.ca https://api.dev.truenorthpass.ca`.
- Production deploys only through Actions → **Deploy prod** (a person starts it). Never `npm run deploy:prod` unless the owner asks.
- GitHub run logs are not readable from here (private repo, no GitHub CLI). Diagnose from AWS instead:
  CloudTrail `lookup-events` in the target account (filter on `errorCode`, `AssumeRoleWithWebIdentity`), then
  CloudFormation `describe-stack-events` for `*_FAILED`.
- Always pass the profile explicitly (`--profile citizenship-dev|prod`). Never `export AWS_PROFILE`: the shell keeps it,
  and later commands silently hit the wrong account.
- GitHub's OIDC `sub` can use immutable IDs (`repo:owner@<id>/name@<id>:environment:<env>`); the roles in
  `infra/lib/ci.ts` accept both forms. Changing them needs a person to run `npm run ci:dev` / `ci:prod`.
- Two failed fix attempts on the same CI error → stop and report what was tried.
