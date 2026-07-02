# Changelog

All notable changes to the QualGraph Scenario Lab are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versioning: [SemVer](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **Engine adapter fast-follow rule types**: `event_order` maps onto the product's new
  `optional_events` contract field (Qualiber ≥ 0.5.0+#56 — "if both occur, in this order"),
  and standalone `required_properties` maps onto a required single-event path (event absence
  fails, per ground-truth semantics; all failures reported as `schema_mismatch`). Measured
  effect: storm pack `deterministicValidationCorrectness` 0 → 0.467 (overall 0.83 → 0.87);
  retail baseline unchanged at 1.0. Remaining gaps (`forbidden_event`,
  `stable_idempotency_key`) stay honestly `inconclusive` — Phase 2 validator work.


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
