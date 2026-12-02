#!/bin/sh
# Stores one key in the environment's PaymentSecrets secret (AWS Secrets Manager) without the value ever appearing on
# screen, in shell history, in a file or in a chat. Existing keys in the secret are kept.
#   sh scripts/set-secret.sh ANTHROPIC_API_KEY dev      (then: prod)
# Keys: ANTHROPIC_API_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, PAYPAL_CLIENT_ID, PAYPAL_SECRET, REVENUECAT_WEBHOOK_AUTH.
# The API caches secrets for 5 minutes, so a new key works within about 5 minutes.
set -e
key=${1:?usage: set-secret.sh KEY_NAME dev|prod}; env=${2:?usage: set-secret.sh KEY_NAME dev|prod}
case "$env" in dev|prod) ;; *) echo "environment must be dev or prod"; exit 1 ;; esac
case "$key" in ANTHROPIC_API_KEY|STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET|PAYPAL_CLIENT_ID|PAYPAL_SECRET|REVENUECAT_WEBHOOK_AUTH) ;; *) echo "unknown key $key"; exit 1 ;; esac
profile=citizenship-$env; region=ca-central-1
arn=$(aws cloudformation describe-stacks --stack-name CitizenshipApp --profile "$profile" --region "$region" \
  --query "Stacks[0].Outputs[?OutputKey=='SecretArn'].OutputValue" --output text)
printf 'Paste the value for %s (%s). Nothing is shown while you type; press Enter: ' "$key" "$env"
stty -echo 2>/dev/null; IFS= read -r value; stty echo 2>/dev/null; echo
[ -n "$value" ] || { echo "empty value, nothing changed"; exit 1; }
case "$key" in
  ANTHROPIC_API_KEY) case "$value" in sk-ant-*) ;; *) echo "That doesn't look like an Anthropic key (it should start with sk-ant-). Nothing changed."; exit 1 ;; esac ;;
  STRIPE_SECRET_KEY) case "$value" in sk_*|rk_*) ;; *) echo "Expected a Stripe key starting with sk_ or rk_. Nothing changed."; exit 1 ;; esac ;;
  STRIPE_WEBHOOK_SECRET) case "$value" in whsec_*) ;; *) echo "Expected a Stripe webhook secret starting with whsec_. Nothing changed."; exit 1 ;; esac ;;
esac
# Merge into the existing JSON; the value travels through the environment of one child process only.
merged=$(aws secretsmanager get-secret-value --secret-id "$arn" --profile "$profile" --region "$region" --query SecretString --output text |
  KEY="$key" VALUE="$value" python3 -c 'import sys,json,os; d=json.load(sys.stdin); d[os.environ["KEY"]]=os.environ["VALUE"]; print(json.dumps(d))')
aws secretsmanager put-secret-value --secret-id "$arn" --secret-string "$merged" --profile "$profile" --region "$region" >/dev/null
unset value merged
echo "Saved $key in $env (${#key} chars of name only; the value was not printed). Allow about 5 minutes for the API to pick it up."
