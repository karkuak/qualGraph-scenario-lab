# Changelog

All notable changes to the QualGraph Scenario Lab are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versioning: [SemVer](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-07-02

Initial release.

### Added
- Four scenario packs: retail checkout payment retry (+ storm variant pack with entropy
  variants), KU bookshelf weblab/symphony, KU entitlement experiment drift — each with ground
  truth, provenance sidecars, entropy profiles, causal graphs, and unsupported-claim traps.
- Runtime: `validate` / `run` / `run-all`, entropy variants, hidden-ground-truth scoring,
  evaluation reports (JSON + Markdown), guardrail checks (bounded language, unsupported
  claims, deterministic gates).
- Simulated QualGraph modules (impact draft, test recommendation, deterministic validation,
  failure clusters, release evidence pack).
- **Real-engine adapter**: `--engine telemetrytest` runs the shipped TelemetryTest AI
  (Qualiber packaged action) as the deterministic validator; unsupported rule types surface
  as `scope_unknown`, never faked.
- Dev process (mirrors `karkuak/qualiber`): preprod/main branch model, Conventional-Commits +
  pre-push hooks, CI gate (`typecheck · test · build`), Deploy pipeline with per-env manifests
  and `prod-vX.Y.Z` tags, release/rollback/status scripts, branch protection. See
  `docs/MERGE-GUIDE.md`.
