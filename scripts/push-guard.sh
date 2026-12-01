#!/bin/sh
# Refuses a push to main while the previous pipeline run is still deploying (run by .githooks/pre-push).
# GitHub queues runs one at a time, but a new push replaces the queued one and can land mid-deploy; and local deploys
# don't queue at all. So before pushing, the last pushed commit must be live on dev and no dev stack may be changing.
#   exit 0: safe to push.   exit 1: wait (the reason is printed).
# Override only to push a fix for a run that failed:  TNP_PUSH_ANYWAY=1 git push
[ -n "$TNP_PUSH_ANYWAY" ] && { echo "push-guard: skipped (TNP_PUSH_ANYWAY)"; exit 0; }
cd "$(git rev-parse --show-toplevel)" || exit 1
marker="$(git rev-parse --git-dir)/tnp-last-push"
window=2700 # 45 minutes: longer than a full dev run

if ! aws sts get-caller-identity --profile citizenship-dev >/dev/null 2>&1; then
  echo "push-guard: can't check dev (run: aws sso login --profile citizenship-prod). Not pushing."; exit 1
fi
status=$(sh scripts/deploy-status.sh dev 2>/dev/null | tail -1)
if [ "$status" = IN_PROGRESS ]; then
  echo "push-guard: a dev CloudFormation deploy is running. Wait and push again."; exit 1
fi

git fetch -q origin main 2>/dev/null
pushed=$(git rev-parse origin/main)
live=$(curl -s -m 15 https://dev.truenorthpass.ca/version.json | sed -n 's/.*"sha":"\([0-9a-f]*\)".*/\1/p')
if [ "$live" = "$pushed" ]; then
  date +%s > "$marker"; echo "push-guard: previous commit ${pushed%"${pushed#???????}"} is live on dev. OK to push."; exit 0
fi

# The last pushed commit is not live yet: its run is still going, or it failed.
now=$(date +%s)
last_push=$(cat "$marker" 2>/dev/null || echo 0)
signin=$(aws cloudtrail lookup-events --profile citizenship-dev --region ca-central-1 --max-results 1 --output text \
  --lookup-attributes AttributeKey=EventName,AttributeValue=AssumeRoleWithWebIdentity --query 'Events[0].EventTime' 2>/dev/null)
signin_s=$(python3 -c "import sys,datetime;print(int(datetime.datetime.fromisoformat(sys.argv[1]).timestamp()))" "$signin" 2>/dev/null || echo 0)
recent=$(( now - (last_push > signin_s ? last_push : signin_s) ))
if [ "$recent" -lt "$window" ]; then
  echo "push-guard: the run for ${pushed%"${pushed#???????}"} started $((recent / 60)) min ago and isn't live on dev yet. Wait for it, then push."
  echo "            Check: sh scripts/deploy-status.sh dev   (if it failed: fix it, then TNP_PUSH_ANYWAY=1 git push)"
  exit 1
fi
echo "push-guard: ${pushed%"${pushed#???????}"} never reached dev and no run is active: its run probably failed. Pushing (a fix, hopefully)."
date +%s > "$marker"; exit 0
