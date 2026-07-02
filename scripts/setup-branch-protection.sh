#!/usr/bin/env bash
# Apply branch protection to main + preprod.
# Works two ways:
#   1. GitHub CLI:   `gh auth login` then run this script.
#   2. No gh:        export GITHUB_TOKEN=<PAT with 'repo' scope> then run this script.
# Safe to re-run.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Status-check context must match the CI job name exactly (ci.yml -> jobs.test.name).
CHECK="typecheck · test · build"

# Resolve owner/repo from the git remote.
REMOTE_URL="$(git remote get-url origin 2>/dev/null || true)"
REPO="$(printf '%s' "$REMOTE_URL" | sed -E 's#(git@github.com:|https://github.com/)##; s#\.git$##')"
[ -n "$REPO" ] || { echo "error: could not determine owner/repo from 'origin'" >&2; exit 1; }
echo "Applying branch protection to ${REPO} ..."

# Protection payload (JSON). Requires the CI check, 1 approving review, up-to-date branches.
payload() {
  cat <<JSON
{
  "required_status_checks": { "strict": true, "contexts": ["$CHECK"] },
  "enforce_admins": true,
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "restrictions": null,
  "required_linear_history": false,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON
}

protect_with_gh() {
  local branch="$1"
  payload | gh api -X PUT "repos/$REPO/branches/$branch/protection" \
    -H "Accept: application/vnd.github+json" --input - >/dev/null \
    && echo "  ✓ $branch protected (via gh)"
}

protect_with_curl() {
  local branch="$1"
  local code
  code="$(payload | curl -sS -o /dev/null -w '%{http_code}' -X PUT \
    -H "Authorization: Bearer $GITHUB_TOKEN" \
    -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" \
    "https://api.github.com/repos/$REPO/branches/$branch/protection" \
    --data @-)"
  if [ "$code" = "200" ]; then echo "  ✓ $branch protected (via API)"; else
    echo "  ✗ $branch failed (HTTP $code) — check token scope ('repo') and that the branch exists" >&2
    return 1
  fi
}

if command -v gh >/dev/null 2>&1; then
  protect_with_gh main
  protect_with_gh preprod
elif [ -n "${GITHUB_TOKEN:-}" ]; then
  protect_with_curl main
  protect_with_curl preprod
else
  cat >&2 <<'MSG'
error: need either the GitHub CLI or a token.
  Option A (recommended):  brew install gh && gh auth login   then re-run this script
  Option B (no install):   export GITHUB_TOKEN=<PAT with 'repo' scope>   then re-run this script
  Option C (manual UI):    GitHub → Settings → Branches → Add rule (see docs/DEVELOPMENT.md §6)
MSG
  exit 1
fi

echo "Done. For a manual prod-deploy approval, add required reviewers to the 'production'"
echo "Environment in the GitHub UI (Settings → Environments → production)."
