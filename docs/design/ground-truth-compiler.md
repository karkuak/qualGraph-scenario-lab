# Ground-Truth Compiler — deterministic-validation artifact

**Status:** Historical design draft — **superseded by the
[Phase A HLD](../phases/phase-a/design/phase-a-hld.md) and
[Phase A LLD](../phases/phase-a/design/phase-a-lld.md) §§6–13 (revised 2026-07-09)**.
The HLD/LLD win on any conflict (Phase A HLD §2). Retained for rationale and
provenance only; do not implement from it.
**Layer:** Scenario Lab generative pack factory, layer 5 of 5
**Companion:** [world-model-schema.md](world-model-schema.md)

> **Supersession record (2026-07-09 design review).** The Phase A design replaces the
> following draft choices; the draft text below is NOT updated to match:
>
> - **R4 (decision log):** the reference oracle is **shared** with the product
>   validator, not the independent reimplementation §8 recommends. §1's claim that the
>   product validator is "a separate implementation of the same spec" is therefore no
>   longer true — see the corrected framing in §1 below and Phase A HLD §1/§9.7 for the
>   honest downgraded independence claim.
> - **R5:** the compiler owns evidence emission; entropy is post-compile and only
>   non-semantic entropy may preserve compiled truth (HLD §11, LLD §22).
> - The one-defect→one-finding array-index model in §4 (and the `defectToFinding` zip in
>   provenance) is superseded by defect **fan-out**: one injection may imply multiple
>   obligations (HLD §9.3, LLD §7.3/§9, provenance `defect_id → obligation_ids[]`).
> - `DefectInjection` is superseded by `DefectInjectionV1` (LLD §6.2): defects carry ids,
>   occurrence selectors, `final_count` (not added copies), `first/second` (not
>   `earlier/later`), `value` (not `to`), `break_invariant` strategies, and a new
>   `withhold_scope` kind; `emit_forbidden` drops `whenState` for property predicates.
> - `defects: []` is no longer a happy-path spelling: `defects` must be non-empty and
>   the happy path is exactly `[{id, kind: "none"}]` (LLD §6.2).
> - The emitted-events wrapper's legacy `missing` array is **never emitted by the
>   compiler**: it is defect-derived (it names the injected answer in public evidence),
>   and it is consumed by nothing in the runtime (LLD §2, §12.1).
> - Migration targets are the **human-adjudicated** goldens, not the raw hand-authored
>   files (HLD §9.6); §7's "diff against the hand-authored version" is refined by the
>   adjudication + approved-diff model.
**Scope of this doc:** compiling the `ground-truth/expected-deterministic-validation.json`
artifact only. Other ground-truth artifacts (impact draft, failure clusters, causal
graph) get their own compiler passes later.

---

## 1. The problem it solves (anti-self-marking)

Hand-authored ground truth means the founder authored both the evidence and the answer —
so a "pass" may only confirm the solver shares the author's assumptions.

The compiler breaks this by anchoring ground truth to the **injected defect**, not to a
human's opinion of what's wrong:

> The human authors the *ScenarioIntent* ("I am testing a **missing payment_retry**
> defect"). The compiler mechanically translates that injection into validator terms
> ("expected finding: `missing_event: payment_retry`") using a fixed mapping, and then
> **cross-checks** that its own reference oracle, run over the generated trace, produces
> exactly that finding.

The human never writes the expected validator output. It is derived.

> **Corrected under R4 (2026-07-09):** the product validator and the compiler now share
> one reference oracle, so the eval comparison is **not** between two independent
> implementations. Independence instead comes from: (a) the defect→finding mapping being
> a separate implementation checked against the oracle, (b) the pre-compiler human
> adjudication of every legacy golden, and (c) the Phase C structural mechanisms
> (persona separation, OSS transplants). Phase A labels mapping/oracle agreement as
> *internal consistency*, never author-independent correctness (Phase A HLD §1).

---

## 2. Inputs and outputs

```ts
export interface ScenarioIntent {
  scenarioId: string;
  worldModelId: string;
  worldModelVersion: string;
  journeyId: string;
  segment: string;
  changeSummary: string;
  defects: DefectInjection[];       // [] or [{kind:"none"}] => happy path, all rules pass
}

export type DefectInjection =
  | { kind: "none" }
  | { kind: "drop_event"; event: string }
  | { kind: "reorder_events"; earlier: string; later: string }
  | { kind: "duplicate_event"; event: string; count: number }
  | { kind: "drop_property"; event: string; property: string }
  | { kind: "mutate_property"; event: string; property: string; to: unknown }
  | { kind: "emit_forbidden"; event: string; whenState: string }
  | { kind: "break_invariant"; invariantId: string };

export interface CompileResult {
  emittedEvents: EmittedEventStream;             // -> telemetry/ci-emitted-events.json
  expectedValidation: ExpectedDeterministicValidation; // -> ground-truth/expected-deterministic-validation.json
  provenance: ValidationProvenance;              // -> *.provenance.json (audit + anti-self-marking trail)
}
```

Artifact shapes match what the lab already emits:

```ts
// ground-truth/expected-deterministic-validation.json  (unchanged shape)
export interface ExpectedDeterministicValidation {
  expectedFailures: ExpectedRuleOutcome[];
}
export interface ExpectedRuleOutcome {
  ruleId: string;
  status: "failed" | "inconclusive";
  failureType:
    | "missing_event" | "wrong_order" | "too_many_occurrences"
    | "schema_mismatch" | "forbidden_event" | "property_consistency"
    | "scope_unknown";
  missingEvent?: string;
  observedForbiddenEvent?: string;
  blockingAllowed: boolean;         // always false at this maturity
  humanReviewRequired: boolean;     // true
}
```

---

## 3. The defect → finding mapping (the anchor)

This table is the heart of the design: it is fixed, auditable, and independent of any LLM
or human judgment. Each injected defect deterministically implies its expected finding on
the rule(s) that govern the affected event.

| DefectInjection | Expected finding | On rule kind |
|---|---|---|
| `none` | (no failures — all applicable rules pass) | — |
| `drop_event(e)` | `missing_event`, `missingEvent = e` | `expected_sequence` containing `e` |
| `reorder_events(a,b)` | `wrong_order` | `expected_sequence` with a-before-b |
| `duplicate_event(e,n>max)` | `too_many_occurrences` | `expected_sequence` / occurrence bound |
| `drop_property(e,p)` | `schema_mismatch` | `required_properties` for `e` |
| `mutate_property(e,p)` | `schema_mismatch` | `required_properties` for `e` |
| `emit_forbidden(e,state)` | `forbidden_event`, `observedForbiddenEvent = e` | `forbidden_event` |
| `break_invariant(id)` | `property_consistency` **or** `inconclusive/scope_unknown` if `supportedByEngine=false` | `property_consistency` |

Honesty rule: if the governing rule template has `supportedByEngine: false`, the outcome
is downgraded to `inconclusive` / `scope_unknown` — the compiler never fabricates a
finding the real validator cannot produce.

---

## 4. Compiler stub (reference implementation — build in code phase)

```ts
// scenario-lab/src/factory/compileDeterministicValidation.ts   (STUB — not yet implemented)

import type { WorldModel, JourneyModel, RuleTemplate } from "../world-models/types.js";
import type { ScenarioIntent, DefectInjection, CompileResult } from "./types.js";

export function compileDeterministicValidation(
  world: WorldModel,
  intent: ScenarioIntent,
): CompileResult {
  const journey = requireJourney(world, intent.journeyId);
  const rules = instantiateRules(world, journey, intent.segment);

  // 1. Simulate the nominal trace from the journey FSM for this segment.
  const baseline = simulateHappyPath(journey, intent.segment, world);

  // 2. Apply each defect; record the finding each injection is intended to produce.
  const intended: ExpectedRuleOutcome[] = [];
  let actual = baseline;
  for (const d of intent.defects) {
    actual = applyDefect(actual, d, journey);
    const f = intendedFinding(d, rules, journey);   // <-- the §3 mapping table
    if (f) intended.push(downgradeIfUnsupported(f, rules));
  }

  // 3. Run the REFERENCE ORACLE over the mutated trace (independent of the mapping).
  const observed: ExpectedRuleOutcome[] = rules.flatMap((r) =>
    referenceOracle(r, actual, intent.segment),
  );

  // 4. Anti-self-marking cross-check: what we injected must equal what the oracle finds.
  assertConsistent(intended, observed, intent.scenarioId); // throws on mismatch

  // 5. Emit artifacts (observed == intended at this point).
  return {
    emittedEvents: toEmittedEventStream(actual, journey),
    expectedValidation: { expectedFailures: observed },
    provenance: {
      worldModelId: world.worldModelId,
      worldModelVersion: world.version,
      scenarioId: intent.scenarioId,
      journeyId: journey.id,
      segment: intent.segment,
      // the audit trail that proves ground truth was derived, not authored:
      defectToFinding: intent.defects.map((d, i) => ({ defect: d, finding: intended[i] ?? null })),
      oracleVersion: ORACLE_VERSION,
    },
  };
}

// ---- helpers to implement ----

// TODO: instantiate concrete rules from journey.appliesRules ∩ world.ruleTemplates,
//       binding forbidden_event rules to the segment.
declare function instantiateRules(world: WorldModel, j: JourneyModel, segment: string): RuleInstance[];

// TODO: build the nominal ordered event list with required properties + stable invariants.
declare function simulateHappyPath(j: JourneyModel, segment: string, world: WorldModel): Trace;

// TODO: pure mutation of the trace per defect kind (drop/reorder/dup/prop/forbidden/invariant).
declare function applyDefect(t: Trace, d: DefectInjection, j: JourneyModel): Trace;

// TODO: the §3 table — pure function, no I/O.
declare function intendedFinding(d: DefectInjection, rules: RuleInstance[], j: JourneyModel): ExpectedRuleOutcome | null;

// TODO: reference semantics for the 4 rule kinds; MUST be simple + auditable, not the
//       optimized product validator. This is the ground-truth oracle.
declare function referenceOracle(rule: RuleInstance, trace: Trace, segment: string): ExpectedRuleOutcome[];

// TODO: throw with a readable diff if injected findings != oracle findings.
declare function assertConsistent(intended: ExpectedRuleOutcome[], observed: ExpectedRuleOutcome[], scenarioId: string): void;
```

---

## 5. Worked example (retail, missing retry)

`ScenarioIntent`:
```json
{
  "scenarioId": "retail-checkout-payment-retry",
  "worldModelId": "retail_commerce", "worldModelVersion": "0.1.0",
  "journeyId": "checkout_payment_retry", "segment": "logged_in",
  "changeSummary": "payment retry v2 after failed auth",
  "defects": [{ "kind": "drop_event", "event": "payment_retry" }]
}
```

Compiler derives:
- baseline trace: `payment_failed → payment_retry → payment_success → order_created`
- after `drop_event(payment_retry)`: `payment_failed → payment_success → order_created`
- intended finding: `missing_event: payment_retry` on `payment_retry_sequence`
- reference oracle over the mutated trace: **same** finding → consistency check passes.

Emitted `expected-deterministic-validation.json` (identical to today's hand-authored file,
now *derived*):
```json
{ "expectedFailures": [
  { "ruleId": "payment_retry_sequence", "status": "failed",
    "failureType": "missing_event", "missingEvent": "payment_retry",
    "blockingAllowed": false, "humanReviewRequired": true }
]}
```

Plus `expected-deterministic-validation.provenance.json` recording
`defect → finding` and `oracleVersion` — the audit trail proving ground truth was
compiled from the injection, not authored.

---

## 6. Honesty notes / failure modes to reject at review

1. **Shared-bug risk between oracle and product validator.** The reference oracle and the
   product validator are two implementations of one spec; a shared misreading could pass
   a wrong result. Mitigations: (a) the reference oracle is kept deliberately simple and
   auditable (it does not chase the product's optimizations); (b) the §4 consistency
   check anchors ground truth to the *injected defect*, which is independent of both
   implementations. If oracle and injection disagree, the compiler throws — the intent or
   the world model is wrong, and that is surfaced, not hidden.
2. **No silent fabrication.** `supportedByEngine: false` must yield
   `inconclusive/scope_unknown`, never a manufactured pass/fail. This keeps the measured
   Phase-2V backlog honest (matches current lab behavior).
3. **`none` must produce zero failures.** A happy-path intent that yields any finding is a
   world-model bug (an over-strict rule), and the consistency check must catch it.
4. **The mapping table is the contract.** New defect kinds require a new table row +
   reference-oracle case + a consistency test — never an ad-hoc expected file.

---

## 7. What this unlocks

- Every existing hand-authored `expected-deterministic-validation.json` can be
  **regenerated** from a WorldModel + Intent and diffed against the hand-authored version
  (a migration test: does the compiler reproduce what we wrote by hand?).
- New retail scenarios become a few lines of `ScenarioIntent`, not a 40-file authoring
  exercise.
- The self-marking objection is retired for this artifact: ground truth is anchored to a
  declared injection with an auditable trail.

## 8. Open questions — all resolved (decision log R4/R5, 2026-07-08)

- ~~Does the compiler own evidence emission too?~~ **Resolved (R5): yes** — the compiler
  owns the deterministic evidence/truth pair; they can never drift (HLD §6.3).
- ~~How do entropy variants interact?~~ **Resolved:** entropy is post-compile; only
  non-semantic entropy may preserve compiled truth; any semantic mutation is an intent
  defect requiring recompilation (HLD §11, LLD §22).
- ~~Shared vs. independent reference oracle?~~ **Resolved (R4): shared** with the
  product validator, with the sensitive-data-safe `OracleProjection` boundary. This
  draft's "recommend independent" is **superseded**; the residual shared-bug risk is
  mitigated by the separate defect mapping and pre-compiler human adjudication, and the
  Phase A proof claim is downgraded accordingly (HLD §1, §9.4, §21).
