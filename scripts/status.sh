#!/usr/bin/env bash
# One-glance pipeline + deployment status.
# Usage: scripts/status.sh
# Pulls live CI/Deploy state from GitHub (via gh) and local deploy manifests.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

REMOTE_URL="$(git remote get-url origin 2>/dev/null || true)"
REPO="$(printf '%s' "$REMOTE_URL" | sed -E 's#(git@github.com:|https://github.com/)##; s#\.git$##')"

TMP="$(mktemp)"; trap 'rm -f "$TMP"' EXIT

echo "QualGraph Scenario Lab — pipeline status"
echo "======================================"
echo

echo "Branches (local HEADs)"
for b in main preprod; do
  if git rev-parse --verify -q "$b" >/dev/null 2>&1; then
    printf "  %-8s %s\n" "$b" "$(git log -1 --format='%h  %s' "$b")"
  fi
done
echo

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  echo "Recent runs (CI = test gate, Deploy = promotion)"
  gh run list --limit 10 \
    --json status,conclusion,workflowName,headBranch,displayTitle,createdAt >"$TMP" 2>/dev/null \
    || echo '[]' >"$TMP"
  python3 - "$TMP" <<'PY'
import json, sys
rows = json.load(open(sys.argv[1]))
def icon(s, c):
    if s != "completed": return "~"
    return {"success": "PASS", "skipped": "skip", "failure": "FAIL", "cancelled": "cncl"}.get(c, c or "?")
for r in rows:
    print(f"  [{icon(r['status'], r['conclusion']):4}] {r['workflowName']:7} "
          f"{r['headBranch']:9} {r['createdAt'][:16].replace('T', ' ')}  {r['displayTitle'][:46]}")
PY
  echo

  echo "Deploy status by environment (latest Deploy run per branch)"
  for pair in "preprod:preprod" "main:prod"; do
    branch="${pair%%:*}"; env="${pair##*:}"
    gh run list --workflow=Deploy --branch="$branch" --limit 1 \
      --json status,conclusion,createdAt,databaseId >"$TMP" 2>/dev/null || echo '[]' >"$TMP"
    python3 - "$TMP" "$env" <<'PY'
import json, sys
rows = json.load(open(sys.argv[1]))
env = sys.argv[2]
if not rows:
    print(f"  {env:8} (no deploy yet)")
else:
    r = rows[0]
    state = r["conclusion"] or r["status"]
    print(f"  {env:8} {state:5}  {r['createdAt'][:16].replace('T', ' ')}  (run {r['databaseId']})")
PY
  done
  echo

  echo "Prod releases (tags)"
  git ls-remote --tags origin 'prod-v*' 2>/dev/null \
    | sed -E 's#.*refs/tags/##' | sort -V | tail -5 | sed 's/^/  /' \
    || true
  echo
else
  echo "(gh not authenticated — run 'gh auth login' for live CI/deploy status)"
  echo
fi

if ls deployments/*.current.json >/dev/null 2>&1; then
  echo "Local deploy manifests (from scripts/deploy.sh on this machine)"
  for f in deployments/*.current.json; do
    python3 - "$f" <<'PY'
import json, sys
d = json.load(open(sys.argv[1]))
extra = "  (rolled back from %s)" % d["rolled_back_from"] if d.get("rolled_back_from") else ""
print(f"  {d['env']:8} {d['version']:8} {d['sha']:9} {d['deployed_at']}{extra}")
PY
  done
  echo
fi

[ -n "$REPO" ] && echo "Live view:  gh run watch   |   https://github.com/$REPO/actions"
exit 0
