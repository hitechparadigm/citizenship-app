#!/usr/bin/env bash
# Adds an existing user (sign up in the app or admin first) to the Cognito "admin" group.
# Usage: AWS_PROFILE=citizenship-prod ./scripts/make-admin.sh you@example.com
set -euo pipefail
cd "$(dirname "$0")/.."
EMAIL=${1:?email required}
POOL=$(jq -r .CitizenshipApp.UserPoolId cdk-outputs.json)
USERNAME=$(aws cognito-idp list-users --user-pool-id "$POOL" --filter "email = \"$EMAIL\"" --query 'Users[0].Username' --output text)
[ "$USERNAME" = "None" ] && { echo "No user with email $EMAIL — sign up first."; exit 1; }
aws cognito-idp admin-add-user-to-group --user-pool-id "$POOL" --username "$USERNAME" --group-name admin
echo "✓ $EMAIL is now an admin (sign out and back in to refresh the token)."
