#!/usr/bin/env bash
# One-time developer setup: install dependencies and wire up git hooks.
# Usage: scripts/setup.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "[setup] installing dependencies…"
if [ -f package-lock.json ]; then npm ci; else npm install; fi

echo "[setup] enabling version-controlled git hooks (.githooks)…"
git config core.hooksPath .githooks
chmod +x .githooks/* 2>/dev/null || true

echo "[setup] ✓ done. Pre-push will run typecheck + tests; commit-msg enforces Conventional Commits."
