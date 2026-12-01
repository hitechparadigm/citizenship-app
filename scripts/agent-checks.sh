#!/bin/sh
# Checks an AI agent must pass before it ends a turn (run by the Kiro Stop hook in .kiro/hooks/).
# Only checks areas with uncommitted changes, so it is instant when nothing relevant changed.
# Exit 1 with the reason on stderr keeps the agent working; exit 0 lets it finish.
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
changed=$(git status --porcelain --untracked-files=all | cut -c4-)
[ -z "$changed" ] && exit 0
has() { printf '%s\n' "$changed" | grep -Eq "$1"; }
log=$(mktemp); problems=""
tsc() { (cd "$1" && npx --no-install tsc --noEmit) >"$log" 2>&1 || problems="$problems
- $1: type check failed:
$(head -8 "$log")"; }

has '^(infra|backend)/' && tsc infra
has '^backend/' && tsc backend
has '^app/(app|src)/' && tsc app
if has '^backend/'; then (cd backend && npm test --silent) >"$log" 2>&1 || problems="$problems
- backend unit tests failed:
$(grep -E '^not ok|✖|AssertionError|expected|actual' "$log" | head -10)"; fi
if has '^(content/|app/src/data/)'; then node --test content/test/ >"$log" 2>&1 || problems="$problems
- content tests failed:
$(grep -E '✖|AssertionError|message' "$log" | head -10)"; fi

# AGENTS.md rule 9: generated files are committed with their sources.
if has '^content/(source/|build\.mjs)' && ! has '^content/dist/seed\.json'; then
  problems="$problems
- content/source changed but content/dist/seed.json did not: run node content/build.mjs and commit the output."
fi
if has '^landing/.*\.mjs' && ! has '^app/public/landing/'; then
  problems="$problems
- landing/*.mjs changed but app/public/landing did not: run node landing/build.mjs https://truenorthpass.ca https://api.truenorthpass.ca"
fi
# AGENTS.md rule 2: bilingual. A change to one language's lessons needs the other.
if has '^content/source/lessons\.mjs' && ! has '^content/source/fr/'; then
  problems="$problems
- English lessons changed without content/source/fr/: update the French lessons too (or confirm only non-text fields changed)."
fi
# Secrets must never be committed (AGENTS.md rule 4). Scan changed tracked lines and new files.
secret_re='(sk|rk)_live_[A-Za-z0-9]{10,}|sk_test_[A-Za-z0-9]{20,}|whsec_[A-Za-z0-9]{20,}|sk-ant-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}'
hits=$( { git diff HEAD -U0 -- . ':!*package-lock.json' | grep '^+' ; git ls-files --others --exclude-standard -z | xargs -0 grep -IhE "$secret_re" 2>/dev/null; } | grep -cE "$secret_re")
if [ "${hits:-0}" -gt 0 ]; then
  problems="$problems
- $hits changed line(s) look like a secret (Stripe/Anthropic/AWS key, private key or JWT). Remove it, keep it in Secrets Manager, and rotate it if it was ever committed. Do not print the value."
fi
rm -f "$log"
[ -z "$problems" ] && exit 0
printf 'Project checks failed (scripts/agent-checks.sh):%s\n' "$problems" >&2
exit 1
