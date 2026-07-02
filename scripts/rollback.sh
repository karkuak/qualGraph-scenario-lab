#!/usr/bin/env bash
# Roll an environment back to a previously deployed, known-good commit.
# Usage: scripts/rollback.sh <local|preprod|prod> [git-ref]
#   - with no ref: rolls back to the PREVIOUS deploy recorded in deployments/<env>.history
#   - with a ref:  rolls back to that exact commit/tag
#
# Rollback redeploys a commit that already passed the test gate, so it is fast and safe.
set -euo pipefail

ENV="${1:?usage: rollback.sh <local|preprod|prod> [git-ref]}"
case "$ENV" in
  local|preprod|prod) ;;
  *) echo "error: unknown env '$ENV'" >&2; exit 2 ;;
esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

HIST="deployments/$ENV.history"
TARGET="${2:-}"

if [ -z "$TARGET" ]; then
  [ -f "$HIST" ] || { echo "error: no deploy history for $ENV; pass an explicit ref" >&2; exit 1; }
  # second-to-last 'deploy' line = the previous good release; field 4 is the sha
  TARGET="$(grep ' deploy ' "$HIST" | tail -n 2 | head -n 1 | awk '{print $4}')"
  [ -n "$TARGET" ] || { echo "error: no previous deploy to roll back to" >&2; exit 1; }
fi

CURRENT="$(git rev-parse --short HEAD)"
echo "[rollback:$ENV] current=$CURRENT  ->  target=$TARGET"
read -r -p "Proceed with rollback? [y/N] " ans
[ "${ans:-n}" = "y" ] || { echo "aborted"; exit 0; }

git stash push -u -m "pre-rollback-$ENV" >/dev/null 2>&1 || true
git checkout "$TARGET"
if [ -f package-lock.json ]; then npm ci --silent; else npm install --silent; fi
npm run build

TS="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
VERSION="$(node -p "require('./package.json').version")"
mkdir -p deployments
echo "$TS rollback $VERSION $(git rev-parse --short HEAD) (from $CURRENT)" >> "$HIST"
printf '{"env":"%s","version":"%s","sha":"%s","deployed_at":"%s","rolled_back_from":"%s"}\n' \
  "$ENV" "$VERSION" "$(git rev-parse --short HEAD)" "$TS" "$CURRENT" > "deployments/$ENV.current.json"

echo "[rollback:$ENV] ✓ rolled back to $TARGET (detached HEAD)."
echo "  When the fix is ready, return with: git checkout main"
