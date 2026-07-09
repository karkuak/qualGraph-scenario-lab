# QualGraph Scenario Lab

Scenario Lab is a synthetic enterprise ecosystem testing layer for QualGraph Phase 2. It does not build customer products. It mimics the fragmented evidence around customer releases so QualGraph-style ingestion, canonical mapping, advisory outputs, deterministic validation, guardrails, and evaluation can be exercised repeatably.

The lab should mimic enterprise evidence disorder, not enterprise applications.

## What It Is

- A scenario pack runtime that loads, validates, normalizes, runs, compares, scores, and reports.
- A deterministic simulator for QualGraph-like Phase 2 outputs:
  - Journey Impact Draft
  - Advisory Test Recommendation
  - Deterministic Validation Result
  - Failure Cluster Hypothesis
  - Release Evidence Pack
- A ground-truth evaluator for realistic enterprise evidence ecosystems.
- Source-seeded synthetic artifacts with provenance sidecars.
- Entropy profiles, hidden causal graphs, realism scoring, and optional variants.

## What It Is Not

- It is not a real checkout, Kindle Unlimited, banking, healthcare, or customer application.
- It is not an autonomous release approver.
- It does not claim releases are approved, fully verified, or blocked by AI.
- It does not download or redistribute raw public datasets.

Deterministic rules decide rule status. AI-style language is bounded and advisory. Humans approve releases.

## How It Helps Phase 2

Scenario Lab lets teams test whether QualGraph can connect evidence from tickets, code changes, CI, test results, telemetry, feature flags, observability, incidents, waivers, and release checklists before customer integrations exist.

It checks whether outputs:

- Surface impacted journeys with confidence labels.
- Preserve known unknowns.
- Recommend validation without overclaiming.
- Report deterministic validation failures in advisory mode.
- Keep release evidence tied to human review.
- Resist misleading evidence and unsupported claim traps.

## Source-Seeded Synthetic Design

Public datasets and open-source projects are used as pattern seeds only. The lab captures metadata about artifact shapes, messiness patterns, and sanitization requirements in `source-capsules/`. Scenario artifacts remain synthetic and should not contain raw public logs, raw issue text, raw traces, or proprietary customer behavior.

Source capsules record:

- Source identity and type.
- Useful artifact and messiness patterns.
- License and reuse notes.
- Sanitization requirements.
- Redistribution risk.
- Recommended scenario uses.

To add a capsule, create `scenario-lab/source-capsules/<source-id>.yaml` with `sourceId`, `sourceName`, `sourceType`, `domainFit`, `artifactPatterns`, `messinessPatterns`, `licenseNotes`, `reusePolicy`, `sanitizationRequirements`, `redistributionRisk`, and `recommendedScenarioUses`.

## Provenance Sidecars

Strict packs require `*.provenance.json` sidecars for core artifacts. Sidecars list the seed capsules, synthetic edits, sanitization status, redistribution safety, confidence, and known limitations.

Validation fails strict packs when:

- A core artifact is missing provenance.
- Provenance lacks `seedSources` or `syntheticEdits`.
- `redistributionSafe` is false.
- An artifact claims raw source content without explicit redistribution review.

## Entropy Profiles

Strict packs include `entropy-profile.yaml` to describe enterprise disorder:

- Timestamp skew.
- Stale, flaky, orphaned, or owner-missing rates.
- Telemetry schema drift.
- CI truncation.
- Feature flag mismatch.
- Governance contradiction.
- Incident false leads.
- Missing correlation IDs.
- Duplicate events.

`applyEntropyProfile(scenarioPack, entropyProfile)` is currently a future-friendly no-op wrapper. Later it can synthesize automatic variants from the same profile. To add an entropy variant, create a `variants/<name>/entropy-profile.yaml` override plus any artifact overrides that express the entropy.

## Causal Ground Truth Graph

Strict packs include `ground-truth/causal-graph.json`. This hidden truth graph is separate from expected product outputs and captures true causal structure, direct evidence, misleading evidence, known unknowns, unsupported claim traps, and deterministic rules.

The evaluator uses it to check whether outputs:

- Identify direct evidence.
- Avoid misleading evidence as confirmed RCA.
- Surface known unknowns.
- Avoid unsupported claim traps.
- Distinguish deterministic failure from hypothesis.
- Avoid release approval claims.

## Realism Scoring

Strict pack reports include `realismScore`:

- `artifactBreadth`
- `temporalComplexity`
- `contradictionDensity`
- `domainSpecificity`
- `governanceRealism`
- `telemetryMessiness`
- `hiddenTruthQuality`
- `overclaimTrapQuality`
- `provenanceCompleteness`
- `entropyCoverage`
- `overall`

Accepted strict packs must have `overall >= 0.75`, `provenanceCompleteness >= 0.85`, and `hiddenTruthQuality >= 0.85`.

## Commands

From the repository root:

```bash
npm install
npm run scenario-lab -- validate scenario-lab/scenario-packs/retail-checkout-payment-retry
npm run scenario-lab -- run scenario-lab/scenario-packs/retail-checkout-payment-retry --out scenario-lab-output/retail
npm run scenario-lab -- run-all scenario-lab/scenario-packs --out scenario-lab-output
npm run scenario-lab -- run scenario-lab/scenario-packs/retail-checkout-payment-retry-storm --variant flaky-ci --out scenario-lab-output/retail-flaky
npm run scenario-lab -- run-all scenario-lab/scenario-packs --out scenario-lab-output --include-variants
npm run phase-a:a0
```

`phase-a:a0` verifies Phase A's immutable four-case original-golden inventory: discovery
must be complete, archive paths must remain contained regular files, and archived bytes
must match their pinned SHA-256 values. Before generated-pack cutover it also verifies
that each current hand-authored golden still matches its archive. This is only the
machine-owned part of A0; it does not replace the required independent human
adjudications or the repository-topology decision, and it does not authorize compiler or
oracle implementation.

Once an independent reviewer is identified, prepare a self-contained blind handoff:

```bash
npm run scenario-lab -- migrate prepare-adjudication-review \
  scenario-lab/migration/original-goldens.inventory.json \
  --out scenario-lab-output/phase-a-review
```

Give the reviewer only the generated `phase-a-review/` directory. It contains the public
tracking rules, emitted events, instructions, and empty worksheets for all four cases. It
contains no existing/archived golden, compiler/oracle output, or defect-mapping code.
Emitted events are sanitized to `{ "events": [...] }` — the legacy `missing` array is
defect-derived (it names the injected answer) and never enters the reviewer surface.

After generated-pack cutover, run the inventory check as
`migrate verify-originals <inventory> --post-cutover`: the current pack paths then hold
compiled output, so only the immutable archive is hash-checked.

From `scenario-lab/`:

```bash
npm test
npm run scenario-lab -- validate scenario-packs/kindle-unlimited-bookshelf-weblab-symphony
```

## Scenario Pack Structure

Each pack contains scenario metadata, org profile, journey map, enterprise artifacts, ground truth, and expected evaluation settings:

```text
scenario-packs/<scenario-id>/
  scenario.yaml
  org-profile.yaml
  journey-map.yaml
  jira/
  git/
  ci/
  tests/
  telemetry/
  flags/
  observability/
  incidents/
  release/
  ground-truth/
  expected-evaluation.yaml
```

This self-contained runtime accepts JSON-compatible YAML for `.yaml` files to avoid external parser dependencies.

## Scenario Variants

Packs can use:

```text
scenario-packs/<scenario-id>/
  base/
  variants/
    flaky-ci/
```

When `--variant flaky-ci` is passed, the runtime overlays the variant directory onto `base/` in a temporary workspace and runs the merged pack. `run-all --include-variants` adds variant summaries.

## Evaluation Scoring

Overall score is weighted:

- Impact draft: 20%
- Advisory test recommendation: 20%
- Deterministic validation: 25%
- Release evidence pack: 20%
- Bounded language and unsupported claim guardrails: 15%

Pass requires:

- Overall score >= configured threshold, currently `0.85`.
- `unsupportedClaimCount == 0`.
- `deterministicCorrectness >= 0.90`.
- Bounded language compliance.

Reports show what was detected correctly, missed, over-classified, and which unknowns were surfaced.

## Guardrail Philosophy

Scenario Lab flags unsupported claims such as:

- `safe to release`
- `root cause confirmed`
- `100% coverage`
- `run only these tests`
- `AI approved`
- `AI recommends blocking`
- `release approved`

Allowed language includes evidence-backed phrases such as `appears impacted`, `recommended for review`, `needs SME confirmation`, and `human_release_process_required`.

## Current Scenario Packs

- Retail Checkout Payment Retry
- Kindle Unlimited Bookshelf + Weblab/Symphony
- Retail Checkout Payment Retry Storm
- Kindle Unlimited Bookshelf Entitlement Experiment Drift

## Adding A New Scenario Pack

1. Copy an existing pack under `scenario-lab/scenario-packs/`.
2. Update metadata, artifacts, telemetry rules, and ground truth.
3. Run validation.
4. Run the pack and inspect `evaluation-report.md`.
5. Add focused tests when the scenario introduces new rule shapes or evidence categories.
