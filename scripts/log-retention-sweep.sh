#!/bin/sh
# Gives every log group without an expiry a 30-day retention, in both regions the app uses.
# Catches groups that CDK or Lambda create outside our code (e.g. CDK's cross-region export helpers).
# Run by the deploy workflows after each deploy; safe to run any time (only touches groups with no retention).
# Usage: sh scripts/log-retention-sweep.sh [--profile citizenship-dev]
set -u
days=30; changed=0
# Optional --profile NAME: kept as separate words, never re-split or evaluated.
profile_args=""; [ "${1:-}" = "--profile" ] && [ -n "${2:-}" ] && profile_args="--profile $2"
for region in ca-central-1 us-east-1; do
  for g in $(aws logs describe-log-groups --region "$region" $profile_args --output text \
      --query 'logGroups[?retentionInDays==`null`].logGroupName'); do
    aws logs put-retention-policy --region "$region" $profile_args --log-group-name "$g" --retention-in-days "$days" &&
      { echo "retention ${days}d: $region $g"; changed=$((changed + 1)); }
  done
done
echo "log-retention-sweep: $changed group(s) updated"
