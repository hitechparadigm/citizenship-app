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
- Watch runs with the GitHub CLI: `gh run list --limit 5`, `gh run watch <id> --exit-status`,
  `gh run view <id> --log-failed`. Start production with `gh workflow run "Deploy prod" --ref main -f sha=<sha> -f confirm=deploy` only when
  the owner asks. For AWS-side failures also check CloudTrail (`errorCode`) and CloudFormation `*_FAILED` events.
- CI runs Node from `.nvmrc` (same major as the Lambda runtime); a local Node may be newer. Write scripts and test
  commands that work on that version (e.g. `node --test dir/*.test.mjs`, not a bare directory).
- Actions are pinned to a commit SHA with the version in a comment. Update them deliberately, never to `@main`.
- Always pass the profile explicitly (`--profile citizenship-dev|prod`). Never `export AWS_PROFILE`: the shell keeps it,
  and later commands silently hit the wrong account.
- GitHub's OIDC `sub` can use immutable IDs (`repo:owner@<id>/name@<id>:environment:<env>`); the roles in
  `infra/lib/ci.ts` accept both forms. Changing them needs a person to run `npm run ci:dev` / `ci:prod`.
- Two failed fix attempts on the same CI error → stop and report what was tried.
