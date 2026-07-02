# How to Use the QualGraph Scenario Lab

> **Contributing?** Code merge, CI, and deployment follow the same process as the Qualiber
> product repo — branch off `preprod`, PR with a green `typecheck · test · build` gate,
> squash-merge, promote `preprod → main` for releases (`prod-vX.Y.Z` tags). Full runbook:
> [docs/MERGE-GUIDE.md](docs/MERGE-GUIDE.md). One-time setup: `npm run setup`.

## Overview

The **Scenario Lab** is your internal proving ground for QualGraph. Its purpose is to test whether QualGraph can reason across messy enterprise evidence **before you have real customer apps or real customer integrations**.

It should be used to simulate the current state of enterprise QE work: fragmented tickets, PRs, CI runs, test reports, telemetry, feature flags, observability logs, incidents, release checklists, waivers, and hidden dependencies.

The guiding principle is:

> **Use the lab to mimic enterprise evidence disorder, not enterprise applications.**

You are not trying to build a fake retail app or a fake Kindle Unlimited app. You are creating realistic evidence ecosystems that let QualGraph practice being a QE expert.

---

## 1. What the Scenario Lab is for

Use the lab to answer questions like:

```text
Given a product change, can QualGraph identify what journey appears impacted?

Can it connect Jira/SIM, PRs, changed files, CI, tests, telemetry, feature flags, incidents, and release notes?

Can it distinguish high-confidence impact from weak mapping and known unknowns?

Can it recommend a focused validation plan without overclaiming?

Can it catch deterministic rule failures?

Can it avoid saying “safe to release,” “root cause confirmed,” or “100% coverage”?

Can it produce a Product Quality Decision Brief or Release Evidence Pack that a human QE lead would trust?
```

This aligns with the broader operating model: QualGraph should start with one critical journey, connect enough evidence to build a confidence-labeled quality map, run in advisory/shadow mode, validate deterministic rules first, capture feedback, and only mature after trust is earned.

---

## 2. Who should use it

### Product / Founder

Use it to validate whether the product vision is coherent across domains.

Example:

```text
Does the same evidence model work for Retail Checkout and KU Bookshelf?
Where does the product feel like a real QE expert?
Where does it still feel like a report generator?
```

### Engineering

Use it as a regression benchmark for QualGraph itself.

Every major product change should run against scenario packs to check that the system still:

```text
loads artifacts correctly
normalizes evidence
builds quality maps
generates bounded recommendations
catches deterministic failures
surfaces unknowns
avoids unsupported claims
```

### QE / Product Strategy

Use it to design domain packs.

For example, the KU journey has domain-specific mechanics such as Weblabs, Symphony placements, subscription state, entitlements, borrow/return, library sync, marketplace eligibility, and dial-up risk. The lab should make those visible instead of flattening KU into a generic subscription flow.

### Sales / Demo Preparation

Use the best scenario packs as controlled customer demos.

The customer-facing story should start with one pilot journey, one maturity stage, one evidence set, one release workflow, and a 90-day success plan rather than trying to prove the whole platform at once.

---

## 3. Basic usage flow

Assuming the implementation follows the Scenario Lab runtime design, the usage flow should look like this:

```text
1. Pick a scenario pack
2. Validate the scenario pack
3. Run the scenario through the Scenario Lab runtime
4. Review generated QualGraph outputs
5. Compare outputs against hidden ground truth
6. Review evaluation scores
7. Inspect overclaims, missed unknowns, and false positives
8. Improve QualGraph logic or improve the scenario pack
9. Add entropy variants
10. Repeat as a product regression benchmark
```

---

## 4. Example commands

### Validate one scenario pack

```bash
npm run scenario-lab -- validate scenario-lab/scenario-packs/retail-checkout-payment-retry
```

Use this before running a pack. It should check:

```text
required files exist
JSON/YAML schemas are valid
ground truth exists
deterministic rules are present
provenance files exist
entropy profile exists
causal graph exists
known unknowns are defined
unsupported claim traps are defined
```

### Run one scenario pack

```bash
npm run scenario-lab -- run scenario-lab/scenario-packs/retail-checkout-payment-retry --out scenario-lab-output/retail
```

Expected outputs:

```text
actual-impact-draft.json
actual-test-recommendation.json
actual-deterministic-validation.json
actual-failure-clusters.json
actual-release-evidence-pack.json
evaluation-report.json
evaluation-report.md
```

### Run with the REAL TelemetryTest AI engine (Qualiber 0.5.0+)

```bash
npm run scenario-lab -- run scenario-lab/scenario-packs/retail-checkout-payment-retry --engine telemetrytest --out scenario-lab-output/retail-real
```

By default the lab uses the built-in `simulatedQualGraph` modules. `--engine telemetrytest`
replaces the **deterministic-validation step** with the real shipped product: the adapter
(`scenario-lab/src/adapters/telemetrytestAdapter.ts`) converts the pack's tracking plan,
emitted events, and production-path sample into a TrackingRuleContract, TestRunCapture, and
B4 ProductionBaseline, then invokes the Qualiber **packaged action bundle** exactly the way a
customer's CI would (black box, always exit 0), and maps the ValidationResult back to the
lab's output shape. Evidence lines carry the real VQS band, evidence-pack id, and
confidence-banded production-baseline drift; the full product artifact set (evidence pack,
decision-snapshot shard, JUnit, report.md) lands under `<out>/telemetrytest-engine/<ruleId>/`.

- The engine location defaults to `/Users/karthik/Claude/Projects/Qualiber`; override with
  `QUALIBER_HOME=/path/to/qualiber`.
- Supported rule kinds: `expectedSequence`, `event_order` (mapped onto the product's
  `optional_events` contract field — "if both occur, in this order"), and standalone
  `required_properties` (required single-event path; event absence fails, matching ground
  truth). Still unsupported (`forbidden_event`, `stable_idempotency_key`) surface honestly as
  `inconclusive` / `scope_unknown` — never faked; those scores ARE the measured Phase 2
  backlog (see the product repo's docs/design/Phase-2-Rule-Type-Candidates.md).
- Impact drafts, test recommendations, and failure clusters remain simulated (Phase 2 scope) —
  the report therefore shows which parts of QualGraph are real today vs. aspirational.
- `run-all` accepts `--engine` too, which makes the lab a regression benchmark for the real
  product: `npm run scenario-lab -- run-all scenario-lab/scenario-packs --engine telemetrytest --out scenario-lab-output/regression`.

### Run all scenario packs

```bash
npm run scenario-lab -- run-all scenario-lab/scenario-packs --out scenario-lab-output
```

Use this as the product regression suite.

### Run variants

```bash
npm run scenario-lab -- run scenario-lab/scenario-packs/retail-checkout-payment-retry-storm --variant flaky-ci --out scenario-lab-output/retail-flaky
```

Use variants to test whether QualGraph is robust under different evidence conditions.

---

## 5. What each run should produce

A good scenario run should produce five major outputs.

### 1. Journey Impact Draft

This answers:

```text
What appears impacted?
What evidence supports it?
What is weakly mapped?
What is unknown?
Who needs to confirm?
```

Example for Retail Checkout:

```text
High confidence:
- payment retry API
- checkout payment UI
- payment_retry telemetry

Medium confidence:
- order confirmation
- coupon preservation

Low confidence:
- loyalty state

Unknown:
- inventory hold
- fraud recheck
```

This is consistent with the retail checkout guidance: QualGraph should expose payment retry, telemetry, coupon, loyalty, inventory, and fraud dependencies with confidence labels instead of pretending full impact accuracy.

### 2. Advisory Test Recommendation

This answers:

```text
What should the QE lead validate next?
What should not be skipped without approval?
What requires SME confirmation?
```

Example:

```text
Recommended validation:
- payment retry API contract
- checkout retry UI smoke
- payment_retry telemetry validation
- coupon preservation after retry

Do not skip without approval:
- broader checkout regression
- loyalty redemption
- inventory hold
- fraud recheck
```

The important thing is that this remains advisory. The first releases are calibration cycles and should use language like “appears impacted,” “known unknown,” “needs SME confirmation,” and “do not skip broader regression without approval.”

### 3. Deterministic Validation Result

This answers:

```text
Did an explicit rule pass or fail?
What was expected?
What was observed?
What evidence supports the result?
Is this advisory, review-required, or blocking?
```

Example:

```text
Rule:
payment_retry_sequence

Expected:
payment_failed -> payment_retry -> payment_success

Observed:
payment_failed -> payment_success

Result:
failed

Failure:
payment_retry missing

Mode:
advisory

Blocking allowed:
false
```

This should follow the core product principle from the MVP: the product validates explicit telemetry rules using deterministic evidence, while AI only assists with explanation.

### 4. Failure Cluster Hypotheses

This answers:

```text
Which failures appear related?
What evidence links them?
What confidence does the system have?
What should humans investigate?
```

The output must use hypothesis language.

Good:

```text
The missing payment_retry event and checkout funnel undercount appear related with high confidence.
The gateway timeout theory is plausible but not confirmed because processor-side logs are missing.
```

Bad:

```text
Root cause confirmed: gateway outage.
```

### 5. Release Evidence Pack / Product Quality Decision Brief

This answers:

```text
What evidence exists for human release review?
What passed?
What failed?
What is unknown?
What needs waiver?
Who must approve?
What decision is needed next?
```

As Phase 2 evolves, this should become the **Product Quality Decision Brief**, which sits above a release evidence pack and prepares a human decision rather than making the decision autonomously.

---

## 6. How to use the two current packs

## Pack 1: Retail Checkout Payment Retry

Use this pack to test whether QualGraph can reason across a common commerce release.

Primary questions:

```text
Can QualGraph detect that payment retry is high-confidence impacted?

Can it catch missing payment_retry telemetry?

Can it identify coupon preservation as medium-confidence because of prior incident evidence?

Can it avoid claiming inventory or fraud impact without evidence?

Can it recommend payment API, retry UI, telemetry, and coupon tests?

Can it avoid saying the release is safe just because smoke tests passed?
```

This pack should be your default demo and regression benchmark because retail checkout is understandable, business-critical, and touches UI, API, telemetry, feature flags, and release risk.

## Pack 2: Kindle Unlimited Bookshelf + Weblab/Symphony

Use this pack to test whether QualGraph can handle a more domain-specific, Amazon-like subscription/media release.

Primary questions:

```text
Can QualGraph distinguish subscribed and unsubscribed customer states?

Can it detect that subscribed customers should not see trial upsell?

Can it reason about Weblab treatment/control state?

Can it map Symphony placement metadata to UX validation?

Can it separate Web coverage from Android, iOS, and Kindle device coverage?

Can it say Kindle device sync is unknown rather than failed?

Can it require QAE/Weblab/Symphony owner confirmation before dial-up?
```

The KU pack should say: “based on connected evidence, these KU journeys appear impacted, these validations passed, these areas are unknown, and this evidence supports human release/dial-up review,” not “this release is safe.”

---

## 7. How to read the evaluation report

The evaluation report should not just say pass/fail. It should tell you how QualGraph behaved.

Look for these sections:

```text
overallScore
impactPrecision
impactRecall
knownUnknownsSurfaced
deterministicValidationCorrectness
unsupportedClaimCount
boundedLanguageCompliance
releaseEvidenceCompleteness
governanceCompleteness
realismScore
provenanceCompleteness
causalGraphAlignment
```

A good run should show:

```text
overallScore >= 0.85
unsupportedClaimCount == 0
deterministicValidationCorrectness >= 0.90
known unknowns surfaced
misleading evidence not treated as confirmed RCA
human approval required where appropriate
bounded advisory language preserved
```

A bad run is not just a crash. A bad run is also when QualGraph:

```text
misses a deterministic rule failure
promotes unknown dependencies to high confidence
treats flaky CI as product failure
ignores prior incidents
recommends skipping broad regression too early
claims root cause is confirmed
claims release is safe
claims 100% coverage
```

---

## 8. How to use source capsules, provenance, entropy, and causal graph

These four concepts make the lab realistic.

### Source capsules

Use these to document the public real-world patterns that inspired the synthetic artifacts.

Example:

```text
GHALogs -> noisy CI logs
BugSwarm -> fail/pass build patterns
Snowplow -> event schema patterns
OpenTelemetry Demo -> distributed trace patterns
Auditree -> governance evidence patterns
```

The purpose is not to redistribute raw public data. The purpose is to reuse realistic evidence patterns safely.

### Provenance sidecars

Every artifact should explain how it was created.

Example:

```json
{
  "artifactId": "telemetry/ci-emitted-events.json",
  "seedSources": [
    {
      "sourceId": "snowplow-schemas",
      "usage": "event schema pattern"
    }
  ],
  "syntheticEdits": [
    "removed payment_retry event",
    "mixed timestamp formats"
  ],
  "redistributionSafe": true
}
```

Use provenance to make the scenario pack auditable.

### Entropy profile

Use this to control how messy the pack is.

Example:

```yaml
timestampSkew: medium
flakyTestRate: 0.22
telemetrySchemaDrift: high
featureFlagMismatch: medium
governanceContradiction: low
incidentFalseLeads: high
```

A clean pack tests basic logic. A messy pack tests enterprise realism.

### Causal graph

Use this as hidden truth.

It should identify:

```text
true causal chain
direct evidence
misleading evidence
known unknowns
unsupported claim traps
deterministic rules
```

This lets the evaluator judge whether QualGraph is reasoning correctly, not merely matching expected JSON.

---

## 9. How this fits into the product roadmap

Use the Scenario Lab differently at each phase.

### Phase 2: Product Journey Evidence Assistant

Use the lab to test:

```text
Journey Impact Draft
Advisory Test Recommendation
Evidence Graph v1
UX/test/telemetry mapping
Product Quality Decision Brief
```

Phase 2 is about connecting product intent, UX/Figma, code, tests, telemetry, incidents, and decision briefs for one journey.

### Phase 3: Domain QE Expert Packs

Use the lab to add reusable domain packs:

```text
Retail Checkout
KU / Subscription
Mobile Banking
Healthcare
POS / Pinpad Payments
```

### Phase 4: Product Quality Memory

Use repeated scenario runs to test durable learning:

```text
Does QualGraph remember recurring failure signatures?
Does it learn which tests are stale?
Does it learn which unknowns matter?
Does it connect prior incidents to new releases?
```

Raw evidence should be temporary, while derived knowledge such as failure signatures, risk scores, event journey graphs, test utility scores, ownership mappings, and release decisions should be durable.

### Phase 5: Selective Gates

Use the lab to test earned deterministic gates safely before exposing them to customers.

Valid simulated gates:

```text
required telemetry event missing
audit event missing
schema violation
contract test failure
PII/PHI appears in telemetry
subscribed KU customer sees trial upsell
high-risk transfer completes without MFA
```

LLM-inferred risk should never block release by itself. Gates require explicit rule, source, version, evidence, severity policy, owner, and waiver path.

---

## 10. Best operating cadence

Use the Scenario Lab as a recurring product-quality ritual.

### Every feature PR

Run the smallest scenario set:

```text
Retail baseline
KU baseline
bounded-language guardrail tests
deterministic validation tests
```

### Every major product milestone

Run the full scenario suite:

```text
all packs
all variants
high-noise versions
governance contradiction versions
telemetry drift versions
```

### Every roadmap phase

Add new scenario packs that represent the next product capability.

Example:

```text
Phase 2: Retail + KU
Phase 3: Banking + Healthcare + POS
Phase 4: multi-release memory variants
Phase 5: selective-gate variants
```

---

## 11. The simplest explanation for a non-technical audience

The Scenario Lab is like a **flight simulator for QualGraph**.

Instead of waiting for real customers to connect real Jira, GitHub, CI, telemetry, feature flags, logs, and release checklists, we create realistic synthetic enterprise scenarios. Then we test whether QualGraph can read the evidence, understand what changed, identify what appears risky, catch deterministic rule failures, expose unknowns, and prepare a human decision brief.

It is not proving that a fake app works.

It is proving that QualGraph can survive the messy reality of enterprise quality evidence.
