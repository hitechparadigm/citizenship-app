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
if has '^(content/|app/src/data/)'; then node --test content/test/*.test.mjs >"$log" 2>&1 || problems="$problems
- content tests failed:
$(grep -E '✖|AssertionError|message' "$log" | head -10)"; fi

# AGENTS.md rule 9: generated files are committed with their sources.
if has '^content/(source/|build\.mjs)' && { ! has '^content/dist/seed\.json' || ! has '^app/src/data/free\.json'; }; then
  problems="$problems
- content/source changed but seed.json or app/src/data/free.json did not: run node content/build.mjs and node landing/build.mjs, and commit all generated files."
fi
if has '^landing/.*\.mjs' && ! has '^app/public/landing/'; then
  problems="$problems
- landing/*.mjs changed but app/public/landing did not: run node landing/build.mjs https://truenorthpass.ca https://api.truenorthpass.ca"
fi
# The website must still pass the browser check (needs Chrome/Edge; skipped quietly when none is installed).
if has '^(landing/|app/public/landing/|scripts/site-check)'; then node scripts/site-check.mjs >"$log" 2>&1; rc=$?
  [ "$rc" -eq 1 ] && problems="$problems
- website browser check failed (node scripts/site-check.mjs):
$(grep -E '^(FAIL|- )' "$log" | head -10)"
fi
# AGENTS.md rule 2: bilingual. A change to one language's lessons needs the other.
if has '^content/source/lessons\.mjs' && ! has '^content/source/fr/'; then
  problems="$problems
- English lessons changed without content/source/fr/: update the French lessons too (or confirm only non-text fields changed)."
fi
# Docs stay consistent with the code (docs/README.md → Keeping docs true).
if has '\.md$|^(infra|scripts|\.github|\.githooks|backend/src|content/dist)/'; then
  node scripts/check-docs.mjs >"$log" 2>&1 || problems="$problems
- $(cat "$log")"
  code=$(printf '%s\n' "$changed" | grep -cE '^(infra/(lib|bin)/|backend/src/routes/|backend/src/index\.ts|\.github/workflows/|scripts/|\.githooks/|infra/cdk\.json|app/app\.json)')
  docs=$(printf '%s\n' "$changed" | grep -cE '\.md$')
  [ "$code" -gt 0 ] && [ "$docs" -eq 0 ] && problems="$problems
- Code that the docs describe changed, but no .md file did. Update the matching doc (docs/README.md says which), or note
  'Docs: none' with a reason in the commit message if nothing a reader relies on changed."
fi
# Secrets must never be committed (AGENTS.md rule 4).
sh scripts/secret-scan.sh --changed >"$log" 2>&1 || problems="$problems
- $(cat "$log")"
rm -f "$log"
[ -z "$problems" ] && exit 0
printf 'Project checks failed (scripts/agent-checks.sh):%s\n' "$problems" >&2
exit 1
