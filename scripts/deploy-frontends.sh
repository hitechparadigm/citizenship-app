#!/usr/bin/env bash
# Builds the Expo web app + admin panel and uploads them to S3/CloudFront.
# Usage: AWS_PROFILE=citizenship-prod ./scripts/deploy-frontends.sh
# Requires: cdk-outputs.json (created by `npm run deploy` in infra/), jq, aws CLI.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=cdk-outputs.json
o() { jq -r ".CitizenshipApp.$1" "$OUT"; }

API=$(o ApiUrl); APP=$(o AppUrl); AUTH=$(o AuthDomain)

# Web app env (keeps RevenueCat keys if already present)
touch app/.env
grep -E '^EXPO_PUBLIC_(RC_|PRICE)' app/.env > /tmp/keep.env || true
cat > app/.env <<EOF
EXPO_PUBLIC_API_URL=$API
EXPO_PUBLIC_CONTENT_URL=$APP/free.json
EXPO_PUBLIC_AUTH_DOMAIN=$AUTH
EXPO_PUBLIC_CLIENT_ID=$(o AppClientId)
EOF
cat /tmp/keep.env >> app/.env

# Admin config
cat > admin/config.js <<EOF
window.ADMIN_CONFIG = { apiUrl: "$API", authDomain: "$AUTH", clientId: "$(o AdminClientId)" };
EOF

echo "▶ Building web app"
(cd app && npx expo export --platform web)
aws s3 sync app/dist "s3://$(o WebBucketName)" --delete
aws cloudfront create-invalidation --distribution-id "$(o WebDistributionId)" --paths "/*" >/dev/null

echo "▶ Uploading admin"
aws s3 sync admin "s3://$(o AdminBucketName)" --delete --exclude "config.example.js"
aws cloudfront create-invalidation --distribution-id "$(o AdminDistributionId)" --paths "/*" >/dev/null

echo "✓ App:   $APP"
echo "✓ Admin: $(o AdminUrl)"
