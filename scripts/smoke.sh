#!/bin/sh
# Post-deploy smoke test. Usage: sh scripts/smoke.sh https://dev.truenorthpass.ca https://api.dev.truenorthpass.ca
# Read-only except for one deliberately unsigned webhook call, which must be rejected.
web=${1:?web URL}; api=${2:?API URL}; fail=0
check() { # name expected-status url [curl args...]
  name=$1; want=$2; url=$3; shift 3
  got=$(curl -s -o /dev/null -m 20 -w '%{http_code}' "$@" "$url")
  if [ "$got" = "$want" ]; then echo "ok   $name ($got)"; else echo "FAIL $name: expected $want, got $got ($url)"; fail=1; fi
}
check "website"            200 "$web/"
check "French website"     200 "$web/fr/"
check "free content"       200 "$web/free.json"
check "pricing API"        200 "$api/pricing"
check "account needs auth" 401 "$api/me"
check "unsigned Stripe webhook is rejected" 400 "$api/pay/stripe/webhook" -X POST -H 'content-type: application/json' \
  -H 'stripe-signature: t=1,v1=00' --data '{"type":"smoke.test","data":{"object":{}}}'
curl -s -m 20 "$api/pricing" | grep -q '"currency"' && echo "ok   pricing has a currency" || { echo "FAIL pricing body"; fail=1; }
exit $fail
