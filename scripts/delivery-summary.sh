#!/bin/sh
# Counts for a project status update, from GitHub issues and labels (needs `gh` with the repo scope).
# Usage: sh scripts/delivery-summary.sh [--since 1d|7d|30d] [owner/repo]
# Prints numbers only; write the narrative yourself (skill status-update).
since=7d
repo=""
while [ $# -gt 0 ]; do
  case "$1" in
    --since) since="$2"; shift 2 ;;
    */*) repo="$1"; shift ;;
    *) echo "usage: delivery-summary.sh [--since 1d|7d|30d] [owner/repo]" >&2; exit 2 ;;
  esac
done
command -v gh >/dev/null 2>&1 || { echo "delivery-summary: gh is not installed" >&2; exit 1; }
case "$since" in
  [0-9]*d) days=${since%d} ;;
  *) echo "delivery-summary: --since takes a number of days such as 7d" >&2; exit 2 ;;
esac
# Portable date arithmetic: GNU date, then BSD date.
cutoff=$(date -u -d "-${days} days" +%F 2>/dev/null || date -u -v-"${days}"d +%F)
r=${repo:+--repo "$repo"}
count() { gh issue list $r --state "$1" --limit 500 ${2:+--search "$2"} --json number --jq 'length' 2>/dev/null || echo "?"; }
echo "Delivery summary (since $cutoff)"
echo "  closed since:            $(count closed "closed:>=$cutoff")"
echo "  open:                    $(count open)"
echo "  open bugs:               $(count open 'label:bug')"
echo "  open P0:                 $(count open 'label:priority:P0')"
echo "  needs verification:      $(count open 'label:needs-verification')"
echo "  waiting on the owner:    $(count open 'label:owner-action')"
echo "  found by tester agents:  $(count all 'label:found-by:tester-agent')"
