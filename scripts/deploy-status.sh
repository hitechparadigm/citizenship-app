#!/bin/sh
# Deploy status of one environment, read from AWS (works without GitHub access).
# Usage: sh scripts/deploy-status.sh dev|prod
# Prints each stack's state and the last GitHub Actions sign-in, then one of:
#   IN_PROGRESS (exit 2): a deploy is running. Do not push or deploy; wait and check again.
#   FAILED      (exit 1): the last deploy failed or rolled back. Fix it before pushing again.
#   OK          (exit 0): nothing running, last deploys succeeded.
env=${1:?usage: deploy-status.sh dev|prod}
# Always the profile named after the environment, never an AWS_PROFILE left over in the shell.
profile=citizenship-$env
state=OK
for region in us-east-1 ca-central-1; do
  aws cloudformation list-stacks --profile "$profile" --region "$region" --output text \
    --query "StackSummaries[?StackStatus!='DELETE_COMPLETE' && starts_with(StackName,'Citizenship')].[StackName,StackStatus,LastUpdatedTime||CreationTime]" |
  while read -r name status at; do printf '%-18s %-12s %-28s %s\n' "$name" "$region" "$status" "$at"; done
  s=$(aws cloudformation list-stacks --profile "$profile" --region "$region" --output text \
    --query "StackSummaries[?StackStatus!='DELETE_COMPLETE' && starts_with(StackName,'Citizenship')].StackStatus")
  case "$s" in *IN_PROGRESS*) state=IN_PROGRESS ;; esac
  [ "$state" != IN_PROGRESS ] && case "$s" in *FAILED*|*ROLLBACK_COMPLETE*) state=FAILED ;; esac
done
last=$(aws cloudtrail lookup-events --profile "$profile" --region ca-central-1 --max-results 1 --output text \
  --lookup-attributes AttributeKey=EventName,AttributeValue=AssumeRoleWithWebIdentity --query 'Events[0].EventTime' 2>/dev/null)
echo "last GitHub Actions sign-in: ${last:-none in the last 90 days}"
echo "$state"
case $state in IN_PROGRESS) exit 2 ;; FAILED) exit 1 ;; esac
