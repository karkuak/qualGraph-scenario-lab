#!/usr/bin/env bash
# Cut a release: bump version, commit, and tag.
# Usage: scripts/release.sh <patch|minor|major|x.y.z>   (default: patch)
# Run this on `preprod` before promoting to `main`.
set -euo pipefail

LEVEL="${1:-patch}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

git diff --quiet && git diff --cached --quiet || {
  echo "error: working tree not clean — commit or stash first" >&2; exit 1; }

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [ "$BRANCH" != "preprod" ]; then
  echo "warning: releasing from '$BRANCH', not 'preprod'"
fi

# npm version bumps package.json, commits, and creates an annotated git tag vX.Y.Z
npm version "$LEVEL" -m "chore(release): v%s"
VERSION="$(node -p "require('./package.json').version")"

echo "✓ Released v$VERSION"
echo "  Next: git push origin $BRANCH --follow-tags"
echo "        then open a PR: preprod -> main"
