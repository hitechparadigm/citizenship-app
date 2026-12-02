#!/bin/sh
# Looks for secrets in changes before they are committed. Prints file:line only, never the value.
# Usage: sh scripts/secret-scan.sh --staged   (pre-commit: what is about to be committed)
#        sh scripts/secret-scan.sh --changed  (agent checks: uncommitted changes and new files)
# Exit 1 if anything looks like a secret. CI also runs gitleaks over the whole history.
cd "$(git rev-parse --show-toplevel)" || exit 0
re='(sk|rk)_live_[A-Za-z0-9]{10,}|sk_test_[A-Za-z0-9]{20,}|whsec_[A-Za-z0-9]{20,}|sk-ant-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|aws_secret_access_key *= *[A-Za-z0-9/+]{40}|-----BEGIN [A-Z ]*PRIVATE KEY-----|eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|gh[pousr]_[A-Za-z0-9]{36}|goog_[A-Za-z0-9]{20,}|appl_[A-Za-z0-9]{20,}'
case "$1" in
  --staged)  diff=$(git diff --cached -U0 --no-color -- . ':!*package-lock.json') ;;
  --changed) diff=$(git diff HEAD -U0 --no-color -- . ':!*package-lock.json'
             # new files: a file name is only ever data here (never part of a command line), whatever it contains
             git ls-files --others --exclude-standard | while IFS= read -r f; do printf '+++ b/%s\n' "$f"; sed 's/^/+/' -- "$f" 2>/dev/null; done) ;;
  *) echo "usage: secret-scan.sh --staged|--changed"; exit 2 ;;
esac
hits=$(printf '%s\n' "$diff" | awk -v re="$re" '
  /^\+\+\+ b\// { file = substr($0, 7); line = 0; next }
  /^@@/ { split($3, a, ","); line = substr(a[1], 2) - 1; next }
  /^\+/ { line++; if ($0 ~ re) print file ":" line }')
[ -z "$hits" ] && exit 0
echo "secret-scan: these lines look like a secret (value not shown):"
printf '  %s\n' $hits
echo "Keep secrets in AWS Secrets Manager. If one was ever committed or pushed, rotate it."
exit 1
