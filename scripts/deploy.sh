#!/usr/bin/env bash
# Deploy the current commit to an environment. (Same contract as the Qualiber product repo.)
# Usage: scripts/deploy.sh <local|preprod|prod>
#
# The lab has no live infrastructure, so "deploy" = run the full scenario suite (the build),
# package the scenario packs + runtime + evaluation reports as an immutable artifact, and
# record a deployment manifest + history line. The rollback contract
# (deployments/<env>.history) is identical to the product repo's.
set -euo pipefail

ENV="${1:?usage: deploy.sh <local|preprod|prod>}"
case "$ENV" in
  local|preprod|prod) ;;
  *) echo "error: unknown env '$ENV' (expected local|preprod|prod)" >&2; exit 2 ;;
esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

SHA="$(git rev-parse --short HEAD)"
VERSION="$(node -p "require('./package.json').version")"
TS="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

echo "[deploy:$ENV] building version $VERSION ($SHA)…"
if [ -f package-lock.json ]; then npm ci --silent; else npm install --silent; fi
npm run build   # run-all (simulated engine) over every pack -> scenario-lab-output/ci-smoke

# ---- artifact: packs + runtime + this run's evaluation reports -------------------------
ARTIFACT_DIR="dist-releases/$ENV"
mkdir -p "$ARTIFACT_DIR"
tar -czf "$ARTIFACT_DIR/${VERSION}-${SHA}.tgz" \
  scenario-lab package.json qualgraph_scenario_lab_usage.md \
  scenario-lab-output/ci-smoke
# ---------------------------------------------------------------------------------------

mkdir -p deployments
echo "$TS deploy $VERSION $SHA" >> "deployments/$ENV.history"
printf '{"env":"%s","version":"%s","sha":"%s","deployed_at":"%s"}\n' \
  "$ENV" "$VERSION" "$SHA" "$TS" > "deployments/$ENV.current.json"

echo "[deploy:$ENV] ✓ deployed $VERSION ($SHA) at $TS"
