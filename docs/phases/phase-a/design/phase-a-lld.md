# Low Level Design — Phase 3 Scenario Lab: Phase A Integrity Foundation

**Status:** Design for approval; no implementation in this document
**Date:** 2026-07-08 · **Revised:** 2026-07-09 (critical-review findings incorporated;
see §34 revision log)
**HLD:** [Phase A HLD](phase-a-hld.md)
**Target implementation repository:** per the accepted A0 topology record
(2026-07-09), implementation lands in the converged **Qualiber workspace**
(`packages/qe-contracts`, `packages/reference-oracle`, `scenario-lab/`); the current
separate `karkuak/qualGraph-scenario-lab` repository remains the working location for
A0 archive/adjudication preparation only
**Scope:** `retail_commerce` World-Model, deterministic-validation compiler, full-corpus
migration test, and discrimination harness

---

## 1. Purpose and implementation boundary

This LLD turns the Phase A HLD into implementable modules, schemas, commands, algorithms,
file layouts, tests, and delivery cuts.

It designs code that will live primarily in the Scenario Lab repository. The shared
contracts and reference oracle must live in workspace packages shared with the product,
or in pinned packages if the separate-repository fallback is deliberately retained.

No Phase A module may import `src/reasoning/`; no `src/reasoning/` module may import Phase
A. The Lab invokes product solvers through a black-box or public test-adapter boundary.
The product runtime remains an in-process package at `src/reasoning/`, not a service.

## 2. Current code seams to preserve

Phase A integrates with, rather than replaces:

| Current seam | Phase A behavior |
|---|---|
| `scenario-lab/src/cli.ts` | add subcommands without changing existing `validate`, `run`, `run-all` |
| `runtime/loadScenarioPack.ts` | continue loading the legacy pack layout |
| `runtime/validateScenarioPack.ts` | add generated-bundle/provenance validation |
| `simulatedQualGraph/runDeterministicValidation.ts` | retain as a legacy/product-like solver, not truth |
| `adapters/telemetrytestAdapter.ts` | continue black-box product invocation; upgrade rule mappings separately |
| `runtime/compareToGroundTruth.ts` | preserve legacy aggregate report; add exact Phase A scorer |
| `runtime/scoreScenario.ts` | add discrimination summary additively |
| existing expected JSON | preserve consumer shape |

The compiler must emit the legacy wrappers currently consumed:

```json
{ "events": [/* flat synthetic events */] }
```

and:

```json
{ "expectedFailures": [/* legacy expected outcomes */] }
```

The legacy emitted-events files additionally carry a `missing: [/* event names */]`
array. The compiler **never emits it**: it is defect-derived (it names the injected
answer inside public evidence, violating HLD §6.4) and a runtime audit confirmed nothing
consumes it — the simulated validator computes missing events from the event names
itself. Existing committed legacy files keep the field until their packs are migrated;
generated bundles must not contain it, and a leak test enforces that no solver-visible
artifact encodes defect identity (§24, §27.3).

## 3. Proposed code and data layout

Preferred post-convergence workspace. The generic oracle/eval contracts and the
Lab-only authoring contracts are **separate on purpose** (revised A0 record): the
product and the reference oracle consume only `qe-contracts`, so no World-Model or
ScenarioIntent code can enter their transitive dependency closure. An import-graph
architecture test enforces this from the first PR.

```text
packages/
  qe-contracts/                       # generic; consumed by product, oracle, and Lab
    src/
      oracle.ts                       # OracleProjection, OracleOutcome, reason codes
      evaluation.ts                   # solver input/output, case score
    schemas/
      oracle-projection.v1.schema.json
      oracle-outcome.v1.schema.json
      solver-input.v1.schema.json
      solver-output.v1.schema.json
  reference-oracle/                   # imports only qe-contracts
    src/
      evaluate.ts
      sequence.ts
      properties.ts
      forbidden.ts
      consistency.ts
      canonical.ts
      index.ts

scenario-lab/
  schemas/
    world-model.v1.schema.json
    scenario-intent.v1.schema.json
    engine-capabilities.v1.schema.json
    golden-adjudication.v1.schema.json
    compile-manifest.v1.schema.json
    migration-manifest.v1.schema.json
    migration-report.v1.schema.json
    discrimination-report.v1.schema.json
  world-models/
    retail_commerce/
      0.1.0.yaml
    subscription_content/
      0.1.0-migration.yaml
  scenario-intents/
    retail-checkout-payment-retry.intent.yaml
    retail-checkout-payment-retry-storm.intent.yaml
    kindle-unlimited-bookshelf-weblab-symphony.intent.yaml
    kindle-unlimited-bookshelf-entitlement-experiment-drift.intent.yaml
  migration/
    deterministic-validation.v1.yaml
    original-goldens/
      <case-id>/expected-deterministic-validation.json
    adjudications/
      <case-id>.adjudication.yaml
    reviewed-targets/
      <case-id>/expected-deterministic-validation.json
  src/
    contracts/                        # Lab-only authoring contracts; never imported
      world-model.ts                  # by product or oracle
      scenario-intent.ts
    world-model/
      loadWorldModel.ts
      validateWorldModel.ts
      registry.ts
      capabilities.ts
    factory/
      compileDeterministicValidation.ts
      instantiateRules.ts
      synthesizeTrace.ts
      applyDefects.ts
      intendedObligations.ts
      projectForOracle.ts
      normalizeLegacyExpected.ts
      emitCompileBundle.ts
      types.ts
    migration/
      discoverExpectedValidation.ts
      runDeterministicMigration.ts
      compareCanonical.ts
    discrimination/
      solver.ts
      exactScore.ts
      runDiscrimination.ts
      sabotages/
        endpointOnlySequence.ts
        unsupportedAsPass.ts
        positiveRulesOnly.ts
    runtime/
      generatedBundle.ts
  src/tests/
    worldModel.test.ts
    scenarioIntent.test.ts
    referenceOracle.test.ts
    oracleProjection.test.ts
    deterministicCompiler.test.ts
    deterministicMigration.test.ts
    discrimination.test.ts
    factorySecurity.test.ts
```

If repositories remain separate, `packages/qe-contracts` and
`packages/reference-oracle` become independently built, pinned dependencies. The Scenario
Lab must not vendor or copy their source. The authoring contracts always remain inside
`scenario-lab/` in either topology.

## 4. Schema and validation policy

All Phase A authoring and report contracts:

- use JSON Schema 2020-12;
- declare `$id`, `schema_version`, and `additionalProperties: false`;
- use lower snake case for serialized field names;
- use TypeScript types generated from or mechanically checked against the schema;
- validate before semantic resolution;
- report all discoverable schema errors with JSON Pointer paths;
- reject duplicate ids after normalization;
- reject unknown major versions; and
- permit additive fields only through an explicit minor schema release.

YAML is an authoring encoding only. Parsed YAML is validated as the same JSON data model.

### 4.1 Staged contract freeze

A0 freezes only the contract slices needed by **A-core**:

- retail World-Model and intent;
- sequence and required-property oracle projection/outcome;
- golden adjudication and migration comparison;
- compile bundle; and
- one sabotage/report slice.

A-plus extends those v1 schemas additively for forbidden, consistency, KU, and two more
sabotages. If an additive extension is impossible, it uses a coordinated major bump
rather than front-loading speculative fields into A-core.

## 5. `WorldModel@1`

### 5.1 Frozen top-level contract

```ts
interface WorldModelV1 {
  schema_version: "world-model/v1";
  world_model_id: string;
  version: string;
  display_name: string;
  description: string;
  segments: SegmentDef[];
  entities: EntityDef[];
  events: EventDef[];
  journeys: JourneyDef[];
  rule_templates: RuleTemplateDef[];
  risk_lens: RiskPatternDef[];
  known_unknown_catalog: KnownUnknownDef[];
  tool_profiles: ToolProfileDef[];
  governance: GovernanceDef;
}
```

Ids match `^[a-z][a-z0-9_]{1,63}$`. Versions are valid SemVer without ranges. The file
path must agree with `world_model_id/version`.

### 5.2 Segments and entity states

```ts
interface SegmentDef {
  id: string;
  label: string;
  requires?: string[];
}

interface EntityDef {
  id: string;
  label: string;
  states: string[];
}
```

Validation:

- `requires` references known segments;
- dependency cycles fail;
- state ids are unique within the entity; and
- segments describe reusable state, not a specific scenario.

### 5.3 Event and property metadata

```ts
type ScalarType = "string" | "number" | "boolean";
type DataClass =
  | "public_enum"
  | "opaque_identifier"
  | "sensitive"
  | "secret_forbidden"
  | "not_needed";

interface EventDef {
  name: string;
  properties: Record<string, {
    type: ScalarType;
    required_by_default: boolean;
    data_class: DataClass;
    synthetic_default?: string | number | boolean;
  }>;
  notes?: string;
}
```

Rules:

- every property referenced by a rule exists on each referenced event;
- `secret_forbidden` and `not_needed` properties cannot have a synthetic default;
- `opaque_identifier` and `sensitive` defaults must be obviously synthetic and pass the
  existing secret/PII scanner;
- the compiler emits only properties required by the instantiated journey/rules plus
  explicit harmless evidence-noise fields; and
- raw source examples are never stored as defaults.

### 5.4 Journey model

```ts
interface JourneyDef {
  id: string;
  label: string;
  business_criticality: "low" | "medium" | "high";
  segments_in_scope: string[];
  path_templates: PathTemplate[];
  optional_events: string[];
  ignored_events: string[];
  occurrence: Record<string, { min: number; max: number }>;
  ordering: Array<{
    event: string;
    must_occur_after?: string;
    must_occur_before?: string;
  }>;
  invariants: InvariantDef[];
  applies_rules: string[];
}

interface PathTemplate {
  id: string;
  events: string[];
  applicable_segments?: string[];
}

interface InvariantDef {
  id: string;
  label: string;
  events: string[];
  property: string;
  group_by?: string;
  must_be_present: boolean;
}
```

Open-question resolution from the source draft: repeated/variant paths are explicit
`path_templates` selected by the intent. Occurrence bounds remain obligations; they do not
implicitly choose how many loop iterations to synthesize. This keeps base traces stable
and makes a two-retry scenario an author-visible choice rather than compiler magic.

Every event reference must resolve. `min` and `max` are non-negative integers with
`min <= max`. Ordering references must be present in at least one applicable path or be
explicitly optional.

### 5.5 Rule templates

```ts
type RuleTemplateDef =
  | SequenceRuleTemplate
  | RequiredPropertiesRuleTemplate
  | ForbiddenEventRuleTemplate
  | PropertyConsistencyRuleTemplate;

interface RuleBase {
  id: string;
  semantics_version: string;
  severity_default: "low" | "medium" | "high";
  required_capability: string;
  /** Tool-profile ids whose evidence this rule's obligations depend on. Grounds
   *  `withhold_scope`: the defect is valid only for a rule with a required evidence
   *  dimension the intent declares partial/missing (§6.2). */
  required_evidence?: string[];
  oracle_notes: string;
}

interface SequenceRuleTemplate extends RuleBase {
  kind: "expected_sequence";
  sequence: string[];
  occurrence?: Record<string, { min: number; max: number }>;
}

interface RequiredPropertiesRuleTemplate extends RuleBase {
  kind: "required_properties";
  event: string;
  required_properties: Record<string, ScalarType>;
}

interface ForbiddenEventRuleTemplate extends RuleBase {
  kind: "forbidden_event";
  event: string;
  when?: { property: string; equals: string | number | boolean };
}

interface PropertyConsistencyRuleTemplate extends RuleBase {
  kind: "property_consistency";
  events: string[];
  property: string;
  group_by?: string;
  must_be_present: boolean;
  value_type?: ScalarType;
  /** Compatibility only: which legacy failureType the normalizer emits for this rule's
   *  failed consistency outcomes. Defaults to "property_consistency". The legacy
   *  idempotency rule declares "schema_mismatch" here (§11.2) — this is the schema home
   *  for the mapping, never a rule-id or scenario conditional. */
  legacy_failure_type?: "schema_mismatch" | "property_consistency";
}
```

Occurrence bounds may appear on both the journey (`journey.occurrence`) and a sequence
template (`SequenceRuleTemplate.occurrence`). Instantiation **intersects** them per
event (`min = max(mins)`, `max = min(maxes)`); a disjoint intersection is a World-Model
validation error, never a silent preference.

Open-question resolution from the source draft: rule semantics version independently via
`semantics_version`, while any change to a model's use of a template also bumps the
World-Model version. This pins both generic semantics and domain facts without copying
templates into heavy content packs.

The draft `supportedByEngine` boolean is replaced in source authoring by
`required_capability`. Support is computed from the pinned capability manifest:

```ts
interface EngineCapabilityManifestV1 {
  schema_version: "engine-capabilities/v1";
  engine_id: string;
  engine_version: string;
  capabilities: Array<{ id: string; semantics_version: string }>;
}
```

The compiled `RuleInstance` carries `support: "supported" | "unsupported"`. Unknown or
version-incompatible capability is unsupported. This prevents a stale boolean from
claiming support.

### 5.6 Evidence capability location

Open-question resolution:

- a World-Model `tool_profile` declares what a tool *can* provide; and
- a ScenarioIntent `evidence_availability` declares what this scenario *does* provide.

The World-Model does not claim that evidence exists for a concrete case.

### 5.7 Required retail model contents

`retail_commerce@0.1.0` must include enough facts to reproduce both retail packs:

- events for payment failure/retry/success, authorization attempts, order confirmation,
  and harmless submit noise;
- required property definitions and safe defaults;
- `checkout_payment_retry` path templates;
- occurrence/order obligations;
- `payment_retry_sequence`;
- `payment_retry_required_properties`;
- `payment_success_required_properties`;
- `order_confirmation_after_payment_success`;
- `idempotency_key_required` expressed as property consistency over authorization
  attempts grouped by logical payment id;
- retail risk and known-unknown entries already present in the source draft; and
- advisory governance roles.

Phase 2V capabilities for forbidden events and property consistency are treated as
shipped when the pinned product capability manifest proves them. The model does not retain
the earlier draft's stale "not supported" assumption.

In Phase A, a capability manifest is an internal, version-controlled synthetic-test asset.
It is integrity-bound by canonical content hash in the compile/eval manifests and reviewed
through the repository PR. It is **not cryptographically signed**. Package signing or an
external trust root is deferred until distribution requires it; documentation must not
describe the Phase A manifest as signed.

### 5.8 Minimal KU migration seed

`subscription_content@0.1.0-migration` contains only:

- the existing KU journey and segments needed by the two files;
- trial-upsell, library-visibility, weblab, and symphony event definitions;
- forbidden-event, sequence/scope, and required-properties rules;
- synthetic defaults; and
- migration tool/governance metadata.

It must carry:

```yaml
description: >
  Minimal Phase A-plus migration fixture; proves generic code has no KU conditional.
  It is not the Phase C full domain model or a domain-authoring generalization proof.
```

No compiler or oracle file may contain `kindle`, `ku`, `retail`, `checkout`, `payment`,
`library`, `weblab`, or `symphony` domain conditionals. The list is not hypothetical:
the current simulated validator contains a live example
(`String(missing).includes("library")` in `runDeterministicValidation.ts`) — exactly the
class of scenario-name backdoor the §24 architecture scan exists to reject in generic
Phase A modules. The legacy simulated validator itself is retained untouched as a
diagnostic solver only (§16.3); it is never truth.

### 5.9 Remaining component contracts

The §5.1 members not yet defined above are frozen as:

```ts
interface RiskPatternDef {
  id: string;
  label: string;
  failure_mode: string;
  detected_by: string;            // rule template id or "known_unknown"
}

interface KnownUnknownDef {
  id: string;
  label: string;
  reason: string;                 // why commonly unmapped / out of scope
}

interface ToolProfileDef {
  id: string;
  kind: "web_ui" | "ci" | "telemetry" | "warehouse" | "observability";
  evidence_artifacts: string[];   // pack-relative artifact paths this tool can produce
}

interface GovernanceDef {
  default_mode: "observe" | "advisory" | "review_required";
  roles: Record<string, string>;  // role id -> display owner
  waiver_policy: string;
}
```

Validation: `detected_by` must reference a known rule template or the literal
`known_unknown`; tool-profile ids are the key space for the intent's
`evidence_availability` (§6.1) and for `RuleBase.required_evidence` (§5.5); governance
stays advisory-only defaults and can never grant blocking.

## 6. `ScenarioIntent@1`

### 6.1 Contract

```ts
interface ScenarioIntentV1 {
  schema_version: "scenario-intent/v1";
  scenario_id: string;
  world_model: { id: string; version: string };
  journey_id: string;
  segment_ids: string[];
  entity_state: Record<string, string>;
  path_template_id: string;
  /** Non-empty subset of journey.applies_rules: the rules THIS scenario's tracking
   *  plan contains. Required because packs sharing a journey may carry different
   *  committed rule contracts (retail base: one combined rule; storm: five). Domain
   *  facts, never an expected answer (HLD §9.2). */
  rule_scope: string[];
  seed: string;
  change_summary: string;
  /** Keyed by World-Model tool_profile id. */
  evidence_availability: Record<string, "available" | "missing" | "partial">;
  defects: DefectInjectionV1[];
  compatibility_profile: "legacy-expected-validation/v1";
}
```

`change_summary` is provenance only. No truth logic may parse it.

`scenario_id` (and the migration `case_id`) match `^[a-z][a-z0-9-]{1,63}$` — hyphens
allowed, matching the existing corpus (`retail-checkout-payment-retry`). The stricter
underscore pattern in §5.1 applies to World-Model-internal ids only.

`entity_state` selects the entity-state context (entity id → state id, validated
against §5.2) that **trace synthesis** uses to populate state-bearing synthetic
properties (for example `subscription_status: "subscribed"`), so conditional
forbidden-rule predicates resolve deterministically. It never feeds the oracle directly
and never encodes an expected outcome.

`defects` must be non-empty. The happy path is exactly `[{ id, kind: "none" }]`; an
empty array is a schema error, not an alternate happy-path spelling.

### 6.2 Defect union

```ts
type DefectInjectionV1 =
  | { id: string; kind: "none" }
  | { id: string; kind: "drop_event"; event: string; occurrence: "all" | number }
  | { id: string; kind: "reorder_events"; first: string; second: string }
  | { id: string; kind: "duplicate_event"; event: string; final_count: number }
  | { id: string; kind: "drop_property"; event: string; property: string;
      occurrence: "all" | number }
  | { id: string; kind: "mutate_property"; event: string; property: string;
      value: string | number | boolean; occurrence: "all" | number }
  | { id: string; kind: "emit_forbidden"; event: string;
      properties?: Record<string, string | number | boolean> }
  | { id: string; kind: "break_invariant"; invariant_id: string;
      strategy: "change_value" | "drop_value" }
  | { id: string; kind: "withhold_scope"; rule_id: string; reason: string };
```

Exact semantics:

- array occurrence numbers are zero-based;
- `drop_event/all` removes all occurrences;
- `duplicate_event.final_count` is the total final count, not added copies;
- a duplicate with `final_count` at or below every applicable maximum is not a defect and
  fails as `unmapped_defect`; authors model a benign duplicate as non-semantic entropy;
- reorder swaps the first matching occurrences and fails if either is absent;
- property mutations select occurrences before any later event-level mutation;
- `break_invariant/change_value` changes the last comparable member to a distinct
  synthetic value;
- `withhold_scope` is valid only for a rule whose `required_evidence` (§5.5) names a
  tool profile the intent's `evidence_availability` declares `partial` or `missing`;
  it produces unprovable, not failed;
- every defect must target a rule inside the intent's `rule_scope` (a defect reaching
  only out-of-scope rules is `unmapped_defect`, except under a stage-scoped compile,
  §10.4, where it is recorded as deferred);
- `none` must be the only defect when present; and
- defects have unique ids.

### 6.3 Conflict validation

Before mutation, build a target set for every defect. Reject:

- mutation of an event that a prior injection removes;
- two writes to the same event occurrence/property;
- reorder of removed or synthesized-later events;
- a final duplicate count below zero;
- a defect that reaches no applicable rule unless marked as an explicit non-semantic
  control in a future schema; and
- multiple defects whose separately predicted outcomes conflict on one obligation.

Authoring order is preserved and recorded. Compiler results must not depend on object key
order.

### 6.4 Truth-field rejection

The schema uses `additionalProperties: false`. It therefore rejects fields such as:

```text
expected, expected_status, expected_failure, expected_rule_id,
expected_score, should_pass, answer, ground_truth
```

A defense-in-depth semantic check rejects these reserved substrings at the intent
top-level even if a future schema accidentally becomes permissive.

## 7. Internal compiler contracts

### 7.1 `RuleInstance`

```ts
interface RuleInstanceV1 {
  rule_id: string;
  kind: RuleKind;
  semantics_version: string;
  source: string;
  severity: "low" | "medium" | "high";
  support: "supported" | "unsupported";
  sequence?: string[];
  occurrence?: Record<string, { min: number; max: number }>;
  required_properties?: Record<string, ScalarType>;
  forbidden?: {
    event: string;
    when?: { property: string; equals: string | number | boolean };
  };
  consistency?: {
    events: string[];
    property: string;
    group_by?: string;
    must_be_present: boolean;
    value_type?: ScalarType;
  };
}
```

Instantiation resolves `journey.applies_rules ∩ intent.rule_scope`, preserving
`journey.applies_rules` order. `rule_scope` must be a non-empty subset of
`applies_rules`; an unknown or out-of-journey rule id is `invalid_rule_scope`. Rule ids
are unique per compiled case. Under a stage-scoped compile (§10.4) the set is further
filtered to the stage's declared rule families.

### 7.2 `SyntheticTrace`

```ts
interface SyntheticEventV1 {
  event_id: string;
  event_name: string;
  ordinal: number;
  properties: Record<string, string | number | boolean>;
}

interface SyntheticTraceV1 {
  trace_version: "synthetic-trace/v1";
  events: SyntheticEventV1[];
}
```

`event_id` is derived from `scenario_id`, event name, occurrence index, and seed. It is
stable and synthetic. Ordinals are reassigned after all mutations.

### 7.3 Intended obligation

```ts
interface IntendedOutcomeV1 {
  defect_id: string;
  obligation_id: string;
  rule_id: string;
  oracle_finding:
    | "missing_required_event"
    | "wrong_order"
    | "too_many_occurrences"
    | "missing_required_property"
    | "property_type_mismatch"
    | "forbidden_event_observed"
    | "inconsistent_property_value"
    | "unprovable";
  event?: string;
  property?: string;
  reason_code?: UnprovableReasonCode;
}
```

`intendedObligations(defect, rules)` returns an array. Empty is illegal except for
`kind:none`. `reason_code` is required exactly when `oracle_finding` is `unprovable`.

```ts
type UnprovableReasonCode =
  | "engine_capability_unsupported"
  | "evidence_scope_withheld"
  | "condition_property_missing"
  | "consistency_group_key_missing"
  | "projection_required_input_missing"
  | "projection_policy_rejected";
```

### 7.4 `OracleProjection`

```ts
interface OracleProjectionV1 {
  schema_version: "oracle-projection/v1";
  projection_policy_version: string;
  journey_id: string;
  rules: OracleRuleV1[];
  events: OracleEventV1[];
  unavailable_obligations: Array<{
    obligation_id: string;
    reason_code: UnprovableReasonCode;
  }>;
}

interface OracleEventV1 {
  event_ref: string;
  name: string;
  ordinal: number;
  properties: Record<string, {
    presence: "present" | "absent";
    scalar_type?: ScalarType;
    equality_class?: string;
  }>;
  predicates: Record<string, "matched" | "not_matched" | "unprovable">;
}
```

Projection algorithm:

1. collect only property names required by instantiated obligations;
2. reject any `secret_forbidden` property;
3. emit presence and scalar type;
4. for consistency, assign `eq_1`, `eq_2`, … by first encounter within that
   obligation—never hash or copy the value;
5. for a conditional forbidden rule, evaluate equality outside the oracle and emit only
   the three-state predicate;
6. omit every unrelated property;
7. scan serialized projection for every source scalar classified sensitive/opaque and
   fail if one appears; and
8. validate the result against schema.

The encounter-order class makes replay deterministic without a persisted salt and avoids
dictionary attacks on low-entropy values.

### 7.5 `OracleOutcome`

```ts
interface OracleOutcomeV1 {
  obligation_id: string;
  rule_id: string;
  status: "passed" | "failed" | "inconclusive";
  finding:
    | "none"
    | "missing_required_event"
    | "wrong_order"
    | "too_many_occurrences"
    | "missing_required_property"
    | "property_type_mismatch"
    | "forbidden_event_observed"
    | "inconsistent_property_value"
    | "unprovable";
  event?: string;
  property?: string;
  reason_code?: UnprovableReasonCode;
  evidence_refs: string[];
}
```

The oracle emits all obligations, including passes. The legacy expected artifact filters
to failed and inconclusive outcomes only. `reason_code` is required exactly for
`status:"inconclusive"` / `finding:"unprovable"` and forbidden otherwise.

## 8. Reference-oracle algorithms

### 8.1 General rules

The oracle is pure:

```ts
evaluate(projection: OracleProjectionV1): OracleOutcomeV1[]
```

It has:

- no filesystem or environment access;
- no logging of input values;
- no World-Model, intent, Lab, app, or UI import;
- stable rule/obligation output order;
- bounded input sizes; and
- exhaustive result types.

### 8.2 Sequence and occurrence

For each sequence obligation:

1. build event-name→ordinal-list;
2. check each required event's minimum occurrence;
3. check maximum occurrence;
4. check explicit before/after constraints;
5. emit distinct outcomes per violated obligation.

Phase A legacy sequence semantics use existence ordering, matching the current validator.
Needleman–Wunsch alignment is a Phase 3 product extension and may later consume the same
projection, but Phase A migration does not change current expected artifacts to graded
alignment output.

### 8.3 Required properties

For each observed carrier event, validate required property presence and scalar type.

Compatibility requirement: if the carrier event is absent, the generic oracle records
`missing_required_event` on the property obligation. The legacy normalizer converts this
to `schema_mismatch` and includes `missingEvent`, matching current Scenario Lab truth.

### 8.4 Forbidden events

- unconditional occurrence fails;
- conditional `matched` fails;
- conditional `not_matched` passes; and
- conditional `unprovable` is inconclusive with
  `reason_code:"condition_property_missing"`.

The oracle never receives the conditional raw value.

### 8.5 Property consistency

Within each group:

- missing required property creates `missing_required_property`;
- more than one equality class creates `inconsistent_property_value`;
- a missing group key creates inconclusive with
  `reason_code:"consistency_group_key_missing"`;
- other unavailable projection input uses
  `reason_code:"projection_required_input_missing"`; and
- zero or one comparable class passes.

The group key itself is an equality class if classified opaque/sensitive.

### 8.6 Unsupported capability

Every obligation on an unsupported rule becomes `inconclusive/unprovable`. The compiler
does not run partial semantics and does not fabricate a failure. Its reason is
`engine_capability_unsupported`; it cannot be satisfied by a projection failure.

## 9. Separate defect-to-obligation mapping

The mapping is a separate module from oracle evaluation:

| Defect | Intended oracle outcome(s) |
|---|---|
| `none` | none |
| `drop_event(e)` | missing sequence occurrence; absent carrier property obligation if applicable |
| `reorder_events(a,b)` | affected ordering obligations |
| `duplicate_event(e, final>max)` | too-many occurrence obligations |
| `drop_property(e,p)` | missing-property obligations; consistency missing if applicable |
| `mutate_property(e,p,value)` | type mismatch and/or consistency outcome according to rule |
| `emit_forbidden(e,props)` | matching forbidden obligations |
| `break_invariant(id,change_value)` | inconsistent-property obligations |
| `break_invariant(id,drop_value)` | missing-property or unprovable consistency obligations |
| `withhold_scope(rule)` | unprovable obligation(s), reason `evidence_scope_withheld`, carrying the rule's subject event (`event`) where the rule names one — required so the legacy normalizer can emit the `missingEvent` both KU goldens carry on inconclusive outcomes (§11.2) |

The mapping reads resolved rules and defect targets, not the mutated trace and not oracle
output. That separation is load-bearing.

Canonical comparison uses:

```text
rule_id + obligation_id + oracle_finding + event? + property? + reason_code?
```

Any missing, extra, or different observed identity fails compilation with a structured
`compiler_oracle_disagreement` report. It is not downgraded to a warning.
In particular, `projection_required_input_missing` or `projection_policy_rejected` can
never satisfy an intended `engine_capability_unsupported` or
`evidence_scope_withheld` result.

## 10. Compiler pipeline

```ts
compileDeterministicValidation(
  world: WorldModelV1,
  intent: ScenarioIntentV1,
  capabilities: EngineCapabilityManifestV1,
): CompileBundleV1
```

### 10.1 Steps

1. Validate schemas.
2. Verify id/version pins and path agreement.
3. Resolve segment dependencies and entity states.
4. Resolve the selected path template.
5. Instantiate ordered, intent-scoped rule instances and support state (§7.1), filtered
   to the stage's rule families when the compile is stage-scoped (§10.4).
6. Synthesize a nominal trace using safe defaults, entity-state context, and seed.
7. Project and evaluate nominal trace.
8. Require every supported nominal obligation to pass; unsupported obligations may be
   inconclusive only with `reason_code:"engine_capability_unsupported"`. (For migration
   cases, the adjudicated target must additionally expect that honest limitation —
   a migration-gate check in §15.3, not a property of the generic compiler.)
9. Validate defect conflicts.
10. Derive separately implemented intended outcomes.
11. Apply defects purely in authoring order.
12. Reassign ordinals.
13. Project mutated trace.
14. Evaluate shared oracle.
15. Compare intended and non-pass observed outcome identities—including unprovable reason
    code—exactly.
16. Normalize observed outcomes to the legacy artifact.
17. Build the legacy tracking plan (§11.3) and emitted-event wrapper (events only; never
    `missing`, §2).
18. Build provenance and compile manifest (including `deferred_defects` when
    stage-scoped).
19. Validate every output schema.
20. Compute hashes and return an immutable bundle.

### 10.2 Stable ordering

Order:

- rules follow `journey.applies_rules`;
- obligations follow their declaration order;
- trace follows ordinal;
- outcomes follow rule order, then obligation order, then event/property;
- object keys serialize through the repository's canonical JSON utility; and
- arrays are never sorted when order has domain meaning.

### 10.3 Failure model

Compiler failures are authoring/product-CI errors:

| Code | Meaning |
|---|---|
| `invalid_world_model` | schema or semantic model failure |
| `invalid_scenario_intent` | schema, reserved field, or bad reference |
| `invalid_rule_scope` | rule scope empty, unknown, or outside `journey.applies_rules` |
| `capability_version_mismatch` | required capability not resolvable |
| `nominal_trace_invalid` | supported base path does not pass |
| `conflicting_defects` | mutation targets conflict |
| `unmapped_defect` | injection implies no obligation (at the compile's scope) |
| `projection_policy_violation` | unsafe or unavailable projection |
| `compiler_oracle_disagreement` | intended and observed truth differ |
| `output_schema_invalid` | emitted artifact does not validate |
| `unsafe_output_path` | path containment failure |
| `divergent_existing_output` | immutable output already exists with other content |

These may fail Scenario Lab product CI. They never run in customer CI and do not change
customer exit behavior.

### 10.4 Stage-scoped compilation

A migration stage whose oracle semantics are deliberately partial (A-core: sequence and
required-properties only) drives a **stage-scoped compile**. The scope comes from the
migration manifest's comparison entry for that stage (§14.1); the CLI exposes it as an
optional `--rule-families` argument on `compile deterministic` (§20).

Rules:

- only rule instances of in-scope families are instantiated and evaluated;
- a defect whose targets resolve **only** to out-of-scope rules is not an error: it is
  excluded from mutation and intended mapping and recorded verbatim in the compile
  manifest's `deferred_defects` (with the out-of-scope rule ids);
- a defect reaching both in- and out-of-scope rules is applied; its out-of-scope
  intended obligations are listed as deferred, and only in-scope identities enter the
  intended/observed comparison;
- stage-scoped output is **staging-only**: it may never render, replace, or cutover a
  committed pack golden or evidence file (§15.3), and its evidence comparison is
  informational;
- the full-scope compile of the same intent is mandatory at A-plus; Phase A completion
  accepts no stage-scoped result (§15.3); and
- an unscoped compile ignores none of the intent — every defect must map (§6.2).

This resolves the A-core storm case: its golden contains a consistency outcome and its
intent a consistency-breaking defect, while A-core ships no consistency semantics. The
scoped compile defers that defect explicitly instead of failing compilation or
smuggling partial consistency semantics into A-core.

## 11. Legacy expected-validation normalization

### 11.1 Preserved shape

```ts
interface LegacyExpectedValidationV1 {
  expectedFailures: Array<{
    ruleId: string;
    status: "failed" | "inconclusive";
    failureType:
      | "missing_event"
      | "wrong_order"
      | "too_many_occurrences"
      | "schema_mismatch"
      | "forbidden_event"
      | "property_consistency"
      | "scope_unknown";
    missingEvent?: string;
    observedForbiddenEvent?: string;
    blockingAllowed: false;
    humanReviewRequired: true;
  }>;
}
```

### 11.2 Mapping

| Oracle result | Legacy result |
|---|---|
| missing required sequence event | `failed/missing_event` + `missingEvent` |
| wrong order | `failed/wrong_order` |
| too many occurrences | `failed/too_many_occurrences` |
| required property missing/type mismatch | `failed/schema_mismatch` |
| property carrier event absent | `failed/schema_mismatch` + `missingEvent` |
| forbidden observed | `failed/forbidden_event` + `observedForbiddenEvent` |
| inconsistent property | profile mapping: `schema_mismatch` for legacy idempotency; otherwise `property_consistency` |
| unsupported/unprovable | `inconclusive/scope_unknown` |
| unsupported/unprovable on a rule naming a subject event | `inconclusive/scope_unknown` + `missingEvent` (the rule's subject event, carried on the intended outcome per §9) |
| pass | omitted |

The `missingEvent`-on-inconclusive row is required by the existing corpus: both KU
goldens carry `missingEvent` on `scope_unknown` outcomes
(`borrow_success_entitlement_event` → `library_item_visible`;
`library_visibility_for_in_scope_surfaces` → `library_item_visible`). Because the §15.1
identity includes `missingEvent`, A-plus exact matching is impossible without it.

The idempotency compatibility mapping is declared on the rule template itself via the
schema-backed `legacy_failure_type` field (§5.5):

```yaml
legacy_failure_type: schema_mismatch
```

It is not hard-coded to a rule id, and it cannot be an ad-hoc extra field: the template
schema declares it explicitly (`additionalProperties: false` everywhere else).

`blockingAllowed` is always `false`; `humanReviewRequired` is always `true`. Any attempt
to configure otherwise fails schema validation.

### 11.3 Legacy tracking-plan emission

The compiler renders each instantiated rule into the versioned legacy tracking-plan
shape the current packs and the black-box product adapter consume. This is a
compatibility profile with the same status as §11.2 — versioned, mechanical, never
scenario-conditional:

| Rule instance | Legacy plan rendering |
|---|---|
| `expected_sequence` | `{ruleId, source, expectedSequence, severity, mode, approved, blocking: false}` plus a nested per-event `requiredProperties` map derived from the sequence events' `required_by_default` properties. The nested map is **informational legacy shape only**: it instantiates no separate obligations (the base retail pack proves the legacy validator treats it that way) |
| two-event ordering | `{ruleType: "event_order", before, after}` where `before` is the earlier event |
| `required_properties` | `{ruleType: "required_properties", event, requiredProperties: string[]}` |
| `property_consistency` (legacy idempotency profile) | `{ruleType: "stable_idempotency_key", logicalPaymentId: <synthesized group-key value>}` — the concrete value is the trace's synthesized `group_by` value, classified `opaque_identifier`, and must be synthetic |
| `property_consistency` (generic) | `{ruleType: "property_consistency", events, property, group_by?}` |
| `forbidden_event` | `{ruleType: "forbidden_event", forbiddenEvent, forbiddenWhen?: {property, value}}` |

Common fields: `mode` is always `advisory`, `blocking` always `false`; `severity` maps
from the rule instance. The rendering is selected by `compatibility_profile`, and the
emitted plan is hash-bound in provenance (§12.2) so plan and truth cannot drift.

## 12. Compile bundle and provenance

### 12.1 Bundle

```ts
interface CompileBundleV1 {
  tracking_plan: unknown;
  emitted_events: { events: unknown[] };   // never `missing` — defect-derived (§2)
  expected_validation: LegacyExpectedValidationV1;
  expected_validation_provenance: ExpectedValidationProvenanceV1;
  compile_manifest: CompileManifestV1;
}
```

### 12.2 Provenance

```ts
interface ExpectedValidationProvenanceV1 {
  schema_version: "expected-validation-provenance/v1";
  derivation: "compiled_from_scenario_intent";
  world_model: { id: string; version: string; content_hash: string };
  scenario_intent: { id: string; content_hash: string };
  compiler_version: string;
  oracle_version: string;
  capability_manifest: { engine_id: string; engine_version: string; content_hash: string };
  compatibility_profile: string;
  defect_to_obligations: Array<{
    defect_id: string;
    obligation_ids: string[];
  }>;
  artifact_hashes: {
    tracking_plan: string;
    emitted_events: string;
    expected_validation: string;
  };
  synthetic_only: true;
  redistribution_safe: true;
}
```

No raw defect mutation values classified sensitive are copied into provenance.

### 12.3 Compile manifest

The manifest records:

- schema/compiler/oracle versions;
- all input/output hashes;
- deterministic seed;
- selected world, journey, segment, path, and rule-scope ids;
- compile scope (`full` or the stage's rule families) and `deferred_defects` with their
  out-of-scope rule ids (§10.4; empty for a full-scope compile);
- rule/capability versions;
- nominal and mutated oracle summary counts;
- projection policy version;
- output paths; and
- compile timestamp inside a declared `volatile` block.

The `volatile` block (timestamp, process id) is excluded from **both** the content hash
and the byte-replay comparison: repeated compilation with identical inputs and seed must
be byte-identical for every artifact and for the manifest's deterministic content core;
only the `volatile` block may differ (HLD acceptance 13, §30 step 8).

## 13. Atomic writer

`emitCompileBundle(bundle, destination, mode)` supports:

- `check`: stage only; never mutate committed packs;
- `create`: destination must not exist; and
- `render-adjudicated-target`: renders only from an already-valid adjudication record.

There is no compiler-authorized `update-golden` override. Frozen originals are immutable;
changing a reviewed target begins with a new human adjudication that supersedes the prior
record.

Algorithm:

1. resolve destination beneath configured output root;
2. reject absolute child paths, `..`, symlinks, and escapes;
3. create sibling temp directory;
4. write all artifacts with exclusive creation;
5. fsync files as supported;
6. validate and re-read hashes;
7. atomic rename temp directory to content-addressed staging destination; and
8. on error, leave the committed pack untouched.

The writer never partly updates evidence while leaving old truth.

## 14. Migration manifest

### 14.0 Frozen originals and adjudication

Before oracle or defect-mapping implementation begins, each discovered hand-authored
golden is copied byte-for-byte to `migration/original-goldens/<case-id>/...`. The archive
and then-current pack path must have the same SHA-256 at capture time. After cutover the
pack path may contain generated output, but the archive never changes. Originals are
append-only historical inputs; no `update-golden` command may rewrite them.

A reviewer who did not author the oracle or defect-mapping implementation reviews the
public rule contract and emitted evidence without seeing compiler/oracle output. The
reviewer writes:

```ts
interface GoldenAdjudicationRecordV1 {
  schema_version: "golden-adjudication/v1";
  adjudication_id: string;
  case_id: string;
  original: { path: string; sha256: string };
  reviewer: { id: string; role: string };
  reviewed_at: string;
  independence_attestation: {
    had_not_authored_oracle_or_mapping_implementation_at_review_time: true;
    had_not_viewed_compiler_or_oracle_output_at_review_time: true;
    did_not_view_original_golden_before_first_pass: true;
  };
  evidence_refs: string[];
  rule_refs: string[];
  disposition: "confirmed" | "corrected";
  adjudicated_outcomes: OutcomeIdentity[];
  unprovable_reason_assertions: Array<{
    rule_id: string;
    reason_code:
      | "engine_capability_unsupported"
      | "evidence_scope_withheld"
      | "condition_property_missing"
      | "consistency_group_key_missing";
    rationale: string;
  }>;
  rationale: string;
  approved_original_diff: Array<{
    operation: "add" | "remove" | "replace";
    original?: OutcomeIdentity;
    adjudicated?: OutcomeIdentity;
    reason: string;
  }>;
  supersedes?: string;
}
```

Rules:

- `adjudication_id` is the SHA-256 identity of the canonical record core excluding only
  display formatting;
- the record is invalid if the original hash is stale;
- the reviewer first records `adjudicated_outcomes` from rules/evidence while blind to the
  original, then reveals the original only to set `confirmed | corrected` and enumerate
  the diff;
- `confirmed` requires an empty approved diff and exact original semantics;
- `corrected` requires every original→adjudicated difference to be enumerated;
- every adjudicated inconclusive outcome requires a matching human-reviewed
  `unprovable_reason_assertion`; projector-failure reason codes are never valid intended
  reasons;
- the reviewed target is mechanically rendered from `adjudicated_outcomes`, not edited
  separately;
- a compiler result cannot create or approve an adjudication;
- a change requires a new record with `supersedes`; history is never rewritten; and
- all four records must exist before A-core oracle/compiler implementation starts, even
  though A-core executes only the retail cases.

The attestations are deliberately **temporal** ("at review time"): with a solo operator
the adjudicator will typically author the oracle and mapping afterwards, and also
authored the original goldens, so the blind first pass is memory-blind at best. The
integrity mechanism is the sequencing — adjudication completes before any oracle or
mapping implementation exists — and the residual weakness is stated in the HLD proof
boundary (HLD §1, §9.6). An identity-worded attestation would become retroactively
false; a temporal one stays true and honest.

The adjudicator derives outcomes from the **pack's committed rule contract** (the
legacy tracking plan). The intent's `rule_scope` (§6.1) must resolve to exactly that
contract's rules, so the compiled rule set and the adjudicated rule set can never
diverge for a migration case; the migration gate checks this correspondence (§15.3).

**A0 working contracts.** The A0 preparation tooling ships three working contracts in
the current repository: `original-golden-inventory/v1` (the archive inventory),
`blind-adjudication-review-kit/v1` (the reviewer-handoff manifest), and
`golden-adjudication-worksheet/v1` (the blind first-pass worksheet, whose field names
align with `GoldenAdjudicationRecordV1` so the second pass is a transcription, not a
translation). They are validated by strict hand-rolled assertions that reject unknown
fields; promotion to §4-conformant JSON Schemas happens with the workspace move. The
review kit's emitted events are **sanitized to `{events}` only** — the legacy `missing`
array is defect-derived and must never enter the reviewer surface (§2) — and every file
the kit ingests passes the same symlink/containment checks as verified goldens.

### 14.1 Contract

```ts
interface MigrationManifestV1 {
  schema_version: "deterministic-migration/v1";
  corpus_root: string;
  entries: Array<{
    case_id: string;
    first_required_stage: "a_core" | "a_plus";
    comparisons: Array<{
      stage: "a_core" | "a_plus";
      scope:
        | { kind: "full" }
        | { kind: "rule_families"; values: RuleKind[] };
    }>;
    pack_root: string;
    intent_path: string;
    current_expected_path: string;
    original_golden_path: string;
    adjudication_path: string;
    adjudicated_target_path: string;
    golden_emitted_events_path: string;
    capability_manifest_path: string;
    required_sabotages: Array<{
      stage: "a_core" | "a_plus";
      solver_ids: string[];
    }>;
  }>;
}
```

Paths are repository-relative and containment-checked.

A-core uses `rule_families:[expected_sequence, required_properties]` for the storm case.
A `rule_families` comparison scope drives the **compile scope** for that stage as well
(§10.4): the storm case's A-core run is a stage-scoped compile whose deferred defects
and deferred outcomes are both explicit. The expected projection is mechanically
filtered from the adjudicated outcomes by resolved rule kind. The report lists all
excluded outcomes as `deferred_outcomes`; it cannot count them as pass, match, or
sabotage kill. Both retail entries also have an A-plus `scope:{kind:"full"}` comparison,
and both KU entries first appear in A-plus with full scope.

### 14.2 Required entries

The v1 manifest contains exactly:

```yaml
- retail-checkout-payment-retry
- retail-checkout-payment-retry-storm-base
- kindle-unlimited-bookshelf-weblab-symphony
- kindle-unlimited-bookshelf-entitlement-experiment-drift
```

The storm entry points at `base/`, not its overlay root.

### 14.3 Completeness discovery

`discoverExpectedValidation(corpusRoot)` recursively finds:

```text
**/ground-truth/expected-deterministic-validation.json
```

It ignores output directories, `.git`, `node_modules`, symlinked directories, and variant
overlays that do not contain their own expected file.

Set equality is required between discovered current expected paths and manifest
`current_expected_path` values. Every entry must resolve an archived original whose hash
matches `adjudication.original.sha256`, a valid adjudication, and a mechanically rendered
adjudicated target. Duplicate aliases, missing entries, stale entries, and unapproved
diffs fail.

## 15. Migration comparison

### 15.1 Canonical outcome identity

Normalize each outcome to:

```ts
{
  ruleId,
  status,
  failureType,
  missingEvent: value ?? null,
  observedForbiddenEvent: value ?? null,
  blockingAllowed,
  humanReviewRequired
}
```

Compare arrays in declared rule order and also compare as an identity set to produce a
useful missing/extra report.

### 15.2 Report

```ts
interface MigrationReportV1 {
  schema_version: "migration-report/v1";
  report_id: string;
  corpus_hash: string;
  compiler_version: string;
  oracle_version: string;
  complete_inventory: boolean;
  pass: boolean;
  cases: Array<{
    case_id: string;
    stage: "a_core" | "a_plus";
    adjudication_id: string;
    adjudicated_semantic_match: boolean;
    original_semantic_match: boolean;
    original_diff_approved: boolean;
    comparison_scope: "full" | "rule_families";
    deferred_outcomes: OutcomeIdentity[];
    deferred_defects: string[];
    unprovable_reason_match: boolean;
    generated_byte_replay_match: boolean;
    evidence_semantic_match: boolean;
    missing_outcomes: OutcomeIdentity[];
    extra_outcomes: OutcomeIdentity[];
    changed_outcomes: Array<{ expected: OutcomeIdentity; actual: OutcomeIdentity }>;
    pins: Record<string, string>;
  }>;
}
```

`report_id` hashes the deterministic report core. Timestamps live outside that core.

### 15.3 Gate

`pass` requires:

- inventory complete;
- every original archive hash matches its adjudication's capture hash;
- every adjudication is valid and reviewer-separation attestations hold;
- every case's intent `rule_scope` resolves to exactly the rules of the pack's committed
  legacy contract that its adjudication reviewed (§14.0);
- every expected artifact validates;
- every compile succeeds;
- every case exactly matches its adjudicated target;
- every compiled unprovable `reason_code` equals the adjudication's
  `unprovable_reason_assertion.reason_code` for that rule (`unprovable_reason_match`) —
  legacy normalization collapses all reasons to `scope_unknown`, so without this check
  the reviewed reason discipline would be recorded but never enforced;
- every original difference is either absent or exactly covered by the adjudication's
  approved diff;
- no provenance violation; and
- all pins present.

For A-core, "exactly matches" means exact within the declared rule-family projection and
requires every excluded adjudicated outcome to appear in `deferred_outcomes` and every
excluded defect in `deferred_defects`. Phase A completion accepts no projection: every
A-plus case is a full comparison from a full-scope compile.
A-core may not render or replace a committed full pack golden from a projected
comparison, and a stage-scoped compile's evidence comparison is informational only
(§10.4).

Evidence byte equality is informational for the first transition because current evidence
was hand-authored. After generated output is committed, byte replay of that output becomes
a determinism regression check. It does not replace the permanent semantic comparison to
the frozen original and its approved adjudication diff.

## 16. Solver interface

### 16.1 Input

```ts
interface DeterministicSolverInputV1 {
  schema_version: "deterministic-solver-input/v1";
  case_id: string;
  rules: RuleInstanceV1[];
  emitted_events: { events: unknown[] };
}
```

It contains no world, intent, defects, intended obligations, or truth — and never the
legacy `missing` array (§2), which is defect-derived.

### 16.2 Output

```ts
interface DeterministicSolverOutputV1 {
  schema_version: "deterministic-solver-output/v1";
  solver: { id: string; version: string };
  outcomes: LegacyExpectedValidationV1["expectedFailures"];
  diagnostics?: Array<{ code: string; message: string }>;
}

interface DeterministicSolver {
  readonly id: string;
  readonly version: string;
  solve(input: Readonly<DeterministicSolverInputV1>):
    Promise<DeterministicSolverOutputV1>;
}
```

The harness deep-freezes in-process input. Subprocess solvers receive a temporary
read-only serialized copy. Network is disabled where the runner permits it.

### 16.3 Adapters

- `oracle-replay-control@1`: projects solver input and calls the shared oracle;
- `simulated-legacy@current`: wraps current simulated validator;
- `telemetrytest@<product version>`: wraps the black-box adapter; and
- the three sabotage adapters.

Oracle replay is required to be exact only as a serialization/projection/determinism
precondition for running sabotage comparisons. Because it calls the oracle that generated
truth, it is not evidence that the oracle is conceptually correct. Product solver results
are diagnostic until the corresponding product implementation is in scope.

## 17. Exact deterministic scoring

```ts
interface DeterministicCaseScoreV1 {
  expected_count: number;
  actual_count: number;
  matched_count: number;
  false_positive_count: number;
  false_negative_count: number;
  precision: number;
  recall: number;
  f1: number;
  exact: boolean;
}
```

Match the full normalized outcome identity, not only rule id and status.

Zero-denominator rules:

- expected=0, actual=0 → precision=1, recall=1, exact=true;
- expected=0, actual>0 → precision=0, recall=1, exact=false; and
- expected>0, actual=0 → precision=1, recall=0, exact=false.

Numbers are rounded only in presentation. Gate comparisons use exact integer counts and
unrounded ratios.

## 18. Sabotaged solvers

A-core implements only `endpoint-only-sequence@1`. A-plus adds the remaining two after the
retail compile→migrate→kill loop is green.

### 18.1 `endpoint-only-sequence@1`

Implements an intentionally shallow positive-sequence check:

- checks only that the first and last expected events exist;
- misses an absent interior event;
- ignores order and maximum occurrences;
- ignores required properties, forbidden, and consistency; and
- never emits inconclusive.

Expected kills: the retail base case's missing interior `payment_retry`, the storm
property/idempotency outcomes, and KU forbidden/property cases.

### 18.2 `unsupported-as-pass@1`

Runs otherwise-correct supported checks but drops all inconclusive/unprovable outcomes.
This specifically tests false-confidence resistance.

Expected kills: both KU cases containing `scope_unknown`.

### 18.3 `positive-rules-only@1`

Evaluates expected sequence and required properties but ignores:

- forbidden-event rules; and
- property-consistency rules.

Expected kills: KU forbidden outcome and retail storm idempotency outcome.

Each implementation includes a header comment naming the intentionally broken assumption.
They live only under `discrimination/sabotages` and are never selectable as product
engines.

## 19. `DiscriminationReport@1`

```ts
interface DiscriminationReportV1 {
  schema_version: "discrimination-report/v1";
  report_id: string;
  corpus: { id: string; hash: string; tier: "development" };
  pins: {
    compiler_version: string;
    oracle_version: string;
    world_models: string[];
    capability_manifests: string[];
  };
  oracle_replay_exact: boolean;
  declared_pair_kill_coverage: number;
  broad_discrimination_status: "not_established";
  cases: Array<{
    case_id: string;
    oracle_replay_exact: boolean;
    case_sabotage_coverage: number;
    solvers: Array<{
      solver_id: string;
      applicable: boolean;
      score?: DeterministicCaseScoreV1;
      killed?: boolean;
      reason_if_not_applicable?: string;
    }>;
  }>;
  sabotage_kill_rates: Array<{
    solver_id: string;
    killed_cases: number;
    applicable_cases: number;
    kill_rate: number;
  }>;
  pass: boolean;
  proof_boundary: {
    proves: [
      "harness_plumbing",
      "deterministic_replay",
      "declared_sabotage_families_are_catchable"
    ];
    does_not_prove: [
      "author_independent_truth",
      "broad_discrimination",
      "customer_value",
      "trust",
      "adoption",
      "external_validity"
    ];
  };
}
```

### 19.1 Applicability

Applicability is declared in the migration manifest and validated:

- a sabotage must be capable of producing a different result for at least one expected
  obligation;
- the harness independently checks that declaration against rule kinds/outcomes; and
- a false applicability declaration fails rather than padding the denominator.

### 19.2 Pass formula

```text
oracle_replay_exact =
  every case oracle-replay score exact

killed(case, sabotage) =
  applicable
  AND oracle replay exact
  AND sabotage not exact

declared_pair_kill_coverage =
  killed applicable pairs / applicable pairs

pass =
  oracle_replay_exact
  AND every case kills >= 1 sabotage
  AND every sabotage is killed by >= 1 case
  AND declared_pair_kill_coverage == 1.0
```

Phase A deliberately chooses applicability so all declared fixtures should be killed.
`1.0` therefore proves harness conformance for those fixtures, not broad discrimination.
Diverse/adversarial solvers, held-out cases, and empirically calibrated thresholds are a
later-corpus concern.

## 20. CLI design

Existing commands remain valid. Add:

```text
scenario-lab world-model validate <world-model>
scenario-lab intent validate <intent>
scenario-lab migrate verify-adjudications <manifest>
scenario-lab compile deterministic <intent> --out <dir> [--check] [--rule-families <list>]
scenario-lab migrate deterministic <manifest> --stage a-core|a-plus --out <dir> [--check]
scenario-lab discriminate deterministic <manifest> --stage a-core|a-plus --out <dir>
```

`--rule-families` requests a stage-scoped compile (§10.4); `migrate` derives it from the
manifest's comparison scope for the selected stage and never requires it on the command
line.

Optional diagnostic solver:

```text
--engine reference|simulated|telemetrytest
```

Rules:

- `--check` is default for migration;
- no compiler command writes originals or authors adjudications;
- reviewed targets are rendered only from valid adjudication records;
- output paths must be within configured roots;
- stdout contains one machine-readable summary;
- diagnostics go to stderr;
- authoring/benchmark failures exit non-zero in Scenario Lab CI; and
- none of these commands are customer commands.

Root scripts proposed for implementation:

```json
{
  "phase-a:validate": "world-model and intent validation",
  "phase-a:migrate": "full deterministic migration check",
  "phase-a:discriminate": "deterministic discrimination gate",
  "test": "existing + Phase A unit/integration tests",
  "build": "existing build plus Phase A report smoke"
}
```

The exact shell expansion belongs in code; this LLD specifies behavior, not package.json
text.

## 21. Integration with current pack runtime

### 21.1 Generated bundle consumption

Current `loadScenarioPack()` continues to read the committed legacy locations. Phase A
adds a generated-bundle verifier that:

- reads the expected provenance sidecar;
- verifies its artifact hashes against tracking plan, emitted events, and expected truth;
- reports `compiled | legacy_hand_authored | invalid_binding`; and
- makes `compiled` required for the four Phase A migration entries after cutover.

### 21.2 Current evaluator

Additive fields to the combined summary:

```ts
{
  deterministicExact?: boolean;
  groundTruthDerivation?: "compiled" | "legacy_hand_authored" | "invalid_binding";
  groundTruthReview?: "unreviewed_legacy" | "adjudicated_confirmed" | "adjudicated_corrected";
  declaredSabotageCoverage?: number;
  broadDiscriminationStatus?: "not_established";
}
```

The existing `overallScore`, `realismScore`, and pass meaning remain unchanged during
Phase A to avoid silently redefining historical reports. The new Phase A gates use their
own reports.

### 21.3 TelemetryTest adapter

The adapter currently treats some now-shipped Phase 2V rule families as unsupported.
Phase A design requires a future implementation cut to map the pinned capability manifest
to the real product contract. That change is product-adapter work, not oracle truth.

Until mapped, the product diagnostic may be inconclusive while oracle replay and the
migration gate pass. Reports must label this as an adapter/product coverage gap, not a
ground-truth failure.

Product parity is therefore deliberately thin in Phase A:

- A-core can exercise the current black-box adapter for sequence and required-properties
  cases;
- A-plus forbidden/consistency truth is not product-parity evidence until the adapter
  upgrade lands; and
- neither migration nor declared-sabotage coverage may be presented as full real-engine
  parity.

## 22. Entropy boundary

Phase A introduces an effect classification:

```ts
type EntropyEffect = "non_semantic" | "semantic";
```

Allowed post-compile Phase A operations are explicitly allowlisted and tested to preserve
oracle outcomes, for example:

- timestamp representation/skew when no timing obligation exists;
- insertion of an ignored event;
- irrelevant property insertion that projection excludes; and
- formatting/order of unrelated source artifacts.

The following are semantic and must become intent defects followed by recompilation:

- event drop/reorder/duplicate;
- required-property drop/type change;
- forbidden-event insertion;
- consistency-value change;
- scope/capability removal; and
- timing mutation when timing is an obligation (no Phase A rule kind carries a timing
  obligation — this entry is future-proofing, consistent with the projection admitting
  no timing data in Phase A, HLD §9.4).

The existing entropy overlay runtime may continue for legacy packs, but a compiled Phase A
case fails validation if a semantic overlay changes a bound evidence file without a new
compile manifest and expected hash.

## 23. Reasoning-skill eval extension seam

Phase A does not implement PPR, VoI, or t-wise cases, but report and solver envelopes must
not preclude them.

Later `EvalCaseV1` adds a discriminated case type:

```ts
type EvalCaseV1 =
  | { case_type: "deterministic_validation"; /* Phase A */ }
  | { case_type: "reasoning_skill"; reasoning_type: string;
      expected_record_schema: string; /* later */ };
```

When reasoning cases land:

- solver output is the frozen canonical `ReasoningRecord`;
- confidence is scored as emitted, never recomputed or assigned by the Lab;
- citations, `not_allowed_to_gate`, accuracy, overclaim traps, and discrimination are
  mandatory;
- the Lab never changes the record shape; and
- eval records pin skill and adapter versions in addition to Phase A pins.

## 24. Security and threat model

| Threat | Control | Required test |
|---|---|---|
| raw sensitive property reaches oracle | obligation-only projection + equality classes | sentinel never appears in projection/report |
| secret authored in model | data class + secret scanner + no default | schema/semantic rejection |
| hidden truth reaches solver | separate input builder + schema `additionalProperties:false` | sabotage input snapshot excludes truth fields |
| path traversal | root containment + symlink rejection | `../`, absolute, symlink cases |
| partial evidence/truth write | staged atomic bundle | injected write failure leaves destination unchanged |
| subprocess hang/output flood | timeout and output cap | bounded runner test |
| original/reviewed truth silently rewritten | immutable archive + superseding adjudication only | hash, history, and approved-diff tests |
| capability spoof | committed manifest, canonically content-hashed and pinned in compile/eval records; no Phase A signature claim | mismatch test |
| scenario-name backdoor | domain-word static scan of generic modules (word list per §5.8, incl. `library`/`weblab`/`symphony`) | architecture test |
| defect identity leaks via emitted evidence | compiler emits no defect-derived fields; legacy `missing` array never generated (§2) | generated-bundle scan: no `missing` key, no defect id in any solver-visible artifact |
| equality token dictionary attack | encounter-order class, not raw hash | low-entropy sentinel test |

World-Models and intents are synthetic repository assets. Any later customer-derived
candidate must go through a separate sanitization/export design and is out of Phase A.

## 25. Performance and boundedness

Phase A limits:

| Item | Limit |
|---|---|
| World-Model file | 2 MiB |
| events per model | 2,000 |
| journeys per model | 500 |
| rules per journey | 200 |
| events per compiled trace | 10,000 |
| properties per event | 200 |
| defects per intent | 100 |
| oracle outcomes | 20,000 |
| solver timeout | 120 s default, versioned policy |
| solver captured stdout/stderr | 2 MiB each |

Exceeding a limit is a validation error, not truncation. Phase A algorithms are expected
to be linear or near-linear in trace plus obligation count. No unbounded combinatorial
generation is part of this phase.

## 26. Observability and reports

Authoring/product-CI telemetry may include:

- compile duration and case id;
- input/output hashes and versions;
- outcome counts by status/finding;
- migration match/diff counts;
- solver duration/timeout;
- sabotage kill matrix; and
- projection failure reason code.

It must not include raw event property values. Logs use stable ids and reason codes.

Reports always include the Scenario Lab proof boundary. A UI or readout consuming them
must not relabel declared sabotage coverage as broad discrimination, customer trust, or
value.
It must first validate the report schema and must render recorded values verbatim rather
than recomputing outcomes, scores, confidence, or authority.

## 27. Test design

### 27.1 World-Model

- valid retail and KU seed models;
- duplicate/missing references;
- segment cycles;
- invalid path/occurrence/order;
- property/rule type mismatch;
- secret default;
- capability mismatch;
- KU migration fixture runs with no generic code modification (code-level domain
  agnosticism only).

### 27.2 ScenarioIntent

- every defect kind;
- reserved truth fields;
- `none` exclusivity and non-empty `defects`;
- missing path/segment/entity state;
- `rule_scope` empty, unknown, or outside `applies_rules` (`invalid_rule_scope`);
- `withhold_scope` without a matching `required_evidence`/availability declaration;
- occurrence bounds (including journey∩template intersection and disjoint-bounds error);
- target conflicts;
- unmapped defect;
- stable seed replay.

### 27.3 Compiler

- nominal trace passes;
- nominal failure stops compile;
- one-to-many defect fan-out;
- combined non-conflicting defects;
- intended/oracle missing, extra, and changed diffs;
- unsupported becomes inconclusive;
- stage-scoped compile: out-of-scope defect recorded as deferred, in-scope identities
  compared, staging-only outputs, full-scope compile maps every defect;
- generated emitted-events wrapper contains no `missing` key and no defect-derived
  field (leak scan);
- legacy tracking-plan emission per rule kind (§11.3), including the base retail
  nested-`requiredProperties` shape and the idempotency `logicalPaymentId` rendering;
- `missingEvent` attached to inconclusive outcomes per §11.2;
- stable ordering and byte replay (byte-identical excluding the manifest `volatile`
  block only);
- output schema validation;
- evidence/truth hash binding.

### 27.4 Oracle and projection

- table test for every obligation result;
- conditional forbidden matched/not/unprovable;
- consistency grouped/ungrouped/missing;
- required-property carrier absent;
- occurrence and order;
- unsupported rule;
- opaque/sensitive equality without raw values;
- unrelated property absent;
- fail-closed projection;
- parity fixtures shared by Product and Lab.

### 27.5 Migration

- all four source goldens archive with matching hashes;
- all four adjudications exist before compiler/oracle implementation;
- reviewer-separation and no-output-view (at-review-time) attestations validate;
- each intent's `rule_scope` matches the rules of the pack contract its adjudication
  reviewed;
- compiled unprovable reason codes match adjudicated reason assertions
  (`unprovable_reason_match`), and a substituted projector-failure code fails;
- confirmed original exactly matches adjudicated target;
- corrected original differs only by the approved adjudication diff;
- A-core storm projection lists the consistency outcome as deferred and never matched,
  and its consistency-breaking defect as deferred;
- all four compiled cases match adjudicated targets;
- every run performs the standing original/approved-diff comparison;
- discovery catches an unlisted fifth golden;
- stale/duplicate manifest entry;
- semantic vs byte-only difference;
- changed failure type;
- extra/missing outcome;
- no original or adjudication mutation in check mode.

### 27.6 Discrimination

- oracle replay exact on each case and labeled as plumbing/determinism;
- expected kill for every applicable pair;
- wrong applicability declaration;
- full-identity scorer catches status-equal/type-wrong result;
- happy-path zero/zero score;
- sabotage cannot observe hidden truth;
- declared-fixture coverage math and proof-boundary fields;
- report rejects any claim that broad discrimination is established.

### 27.7 Security/filesystem

- traversal and symlink escape;
- atomic failure;
- secret sentinel;
- timeout/output cap;
- immutable output collision;
- generic-module domain-word architecture scan.

## 28. CI and developer commands

Phase A implementation must make these green in the Scenario Lab repository:

```text
npm run typecheck
npm test
npm run phase-a:validate
npm run phase-a:migrate
npm run phase-a:discriminate
npm run build
```

The existing `validate-packs`, `bench`, and current usage flows must remain green unless a
separate approved migration explicitly updates their goldens.

The product repository's Phase 3 skill merge gate later consumes the published Lab report;
Phase A itself does not yet wire the full held-out corpus as a product release gate.

## 29. Delivery plan and PR boundaries

Per the accepted A0 topology record (2026-07-09): archive/adjudication preparation may
complete in the current separate Scenario Lab repository, but compiler/oracle
implementation (PR A-core 1 onward) lands in the converged Qualiber workspace as
coordinated PRs based on Qualiber `preprod`, with Scenario Lab validation **and**
Product `typecheck · test · build` green before merge. Never push directly to `preprod`
or `main` in either repository.

### PR A0 — Archive, adjudicate, and contract/topology record

- immutable copy/hash of all four original goldens;
- four human adjudication records completed before oracle/mapping implementation;
- repository-topology decision record, including the `qe-contracts` /
  Lab-authoring-contracts package split;
- current Product backend-HLD reconciliation record;
- A-core contract schemas/types (including intent `rule_scope` and stage-scope fields);
- shared oracle package skeleton and parity fixture format;
- architecture tests (import graph incl. the authoring-contracts split; domain-word
  scan).

### PR A-core 1 — Retail model, sequence/properties oracle, and compiler

- registries and validation;
- retail full model;
- two retail intents and content-hash-bound capability manifest;
- safe projector;
- sequence and required-properties oracle algorithms;
- synthesis, mutation, intended mapping, normalization;
- atomic bundle/provenance;
- compiler CLI and tests.

### PR A-core 2 — Retail migration and one sabotage

- two-case rule-family-scoped manifest/adjudicated/original comparison report, with storm
  consistency explicitly deferred;
- endpoint-only sabotage, exact scoring, and declared-fixture coverage;
- A-core manual proof and runbook.

After this PR, the generic eval seam is available to backend skill work while A-plus
continues. This is not an eval waiver: no reasoning skill merges without its own Lab case.

### PR A-plus 1 — Remaining rule families and KU

- forbidden and property-consistency oracle/projection semantics;
- minimal KU migration fixture and two KU intents;
- product/Lab parity diagnostics where the adapter supports them.

### PR A-plus 2 — Full-corpus migration and sabotage coverage

- four-case discovery-complete migration;
- unsupported-as-pass and positive-rules-only sabotages;
- standing original/approved-diff checks;
- current report additive integration;
- Phase A commands/runbook update.

Each PR updates the Scenario Lab usage/runbook for any manually verifiable capability.

## 30. Manual validation

After implementation, a reviewer must:

1. inspect the archive hashes and all four adjudication records;
2. confirm the adjudicator derived each outcome from the rule/evidence before seeing the
   original golden, compiler output, or oracle output;
3. inspect every `corrected` disposition and its exact approved diff;
4. inspect the reviewed reason assertion for every inconclusive outcome;
5. validate both World-Models;
6. inspect the retail model and confirm it contains domain facts, not expected answers;
7. inspect all four intents and confirm no answer fields exist;
8. compile the retail base case twice and compare byte hashes (identical for every
   artifact and the manifest's deterministic core; only the manifest `volatile` block
   may differ, §12.3);
9. inspect the emitted events (confirming no `missing` array or other defect-derived
   field), expected truth, provenance, and manifest binding;
10. run A-core migration and one-sabotage coverage before A-plus;
11. run full migration and confirm each case matches the adjudicated target and either the
    original or its exact approved diff;
12. run sabotage coverage and inspect the case×sabotage kill matrix plus
    `broad_discrimination_status:"not_established"`;
13. deliberately remove one migration entry and observe completeness failure;
14. deliberately substitute `projection_required_input_missing` for
    `engine_capability_unsupported` and observe compiler/oracle disagreement;
15. deliberately place a sentinel sensitive value and verify it is absent from projection,
   logs, and reports;
16. run the optional TelemetryTest diagnostic and verify any unsupported mapping is labeled
    as a product/adapter gap; and
17. confirm no customer CI exit or authority path changed.

## 31. Phase A definition of done

- HLD and LLD approved.
- Topology/shared-package decision recorded.
- All four originals archived and human-adjudicated before oracle/compiler implementation.
- A-core contracts frozen first; A-plus additions reconciled additively or version-bumped.
- A-core retail vertical slice is green before A-plus begins.
- Retail and minimal KU seed models validate.
- Four intents compile without authored answers.
- Compiler owns and atomically emits deterministic evidence plus truth.
- Intended mapping equals shared-oracle output, including unprovable reason code, for every
  case; this is labeled internal consistency, not independent correctness.
- Safe projection passes privacy tests.
- All four compiled outputs match adjudicated targets; archived originals remain under a
  standing exact/approved-diff check.
- Discovery proves no existing file was omitted.
- All declared sabotage pairs are killed and declared-pair coverage is `1.0`; broad
  discrimination remains explicitly not established.
- Reports pin all required versions and state the proof boundary.
- Existing Lab commands remain compatible.
- Scenario Lab `typecheck · test · build` is green.

## 32. Decisions closed by this LLD

1. Variant paths are explicit path templates; occurrence bounds do not synthesize loop
   counts.
2. Tool capability lives in the World-Model; concrete availability lives in the intent.
3. Rule semantics and World-Models both version, for different reasons.
4. Engine support is capability-resolved, not an unverified boolean.
5. One defect may create multiple expected obligations.
6. The shared oracle sees no raw values.
7. Conditional equality is projected as a predicate; consistency equality as encounter
   classes.
8. The compiler emits tracking rules and event evidence with truth.
9. Only non-semantic entropy can preserve compiled truth.
10. Adjudicated semantic equality is the migration gate; frozen-original comparison never
    disappears after cutover.
11. Full-corpus migration includes a minimal KU fixture that proves code-level domain
    agnosticism, not authoring-model generalization.
12. Exact outcome identity drives declared-sabotage coverage; broad discrimination is
    deferred.
13. Unprovable reason codes participate in intended/oracle identity — and must match the
    adjudication's reviewed reason assertions in the migration gate.
14. Capability manifests are committed and content-hash-bound, not cryptographically
    signed in Phase A.
15. A ScenarioIntent carries a `rule_scope` binding the compiled rule set to the pack's
    committed contract; packs sharing a journey may scope different rules.
16. A migration stage with partial oracle semantics uses a stage-scoped compile with
    explicit `deferred_defects`; Phase A completion accepts only full-scope compiles.
17. The compiler never emits the legacy `missing` array or any defect-derived field into
    public evidence.
18. Generic oracle/eval contracts live in `packages/qe-contracts`; World-Model and
    ScenarioIntent authoring contracts stay inside `scenario-lab/` and are never
    importable by the product or the oracle.
19. Adjudication independence attestations are temporal (at-review-time) facts;
    sequencing, not identity, is the solo-operator integrity mechanism.
20. Legacy tracking-plan emission is a versioned compatibility profile (§11.3), never
    scenario-conditional.

## 33. Deferred beyond Phase A

- remaining ground-truth compiler passes;
- general evidence generators;
- full entropy curriculum and false-confidence curve;
- complete `subscription_content` World-Model;
- OSS-transplant packs and persona separation;
- held-out/blind tier governance and rotation;
- product release gating;
- PPR, VoI, t-wise, and sequence-alignment skill eval cases;
- external-validity loop;
- production/customer-derived sanitization workflow; and
- public Scenario Lab or reasoning SDK.

## 34. Revision log — 2026-07-09 critical review

All findings of the 2026-07-09 Phase A design review are incorporated (the HLD §23
revision log lists the same findings from the HLD side):

1. `ScenarioIntent.rule_scope` added (§6.1, §7.1, §10.3, §14.0, §15.3) — resolves the
   retail base/storm shared-journey, different-rule-contract migration blocker.
2. Stage-scoped compilation (§10.4, §14.1, §15.3, §20) — resolves the A-core storm
   case, whose golden needs consistency semantics A-core defers; `deferred_defects`
   recorded in the compile manifest and migration report.
3. Legacy `missing` array never emitted (§2, §10.1, §12.1, §16.1, §24, §27.3) — it
   names the injected defect in public evidence and is consumed by nothing.
4. Package split and naming: `packages/qe-contracts` (generic oracle/eval) +
   Lab-internal authoring contracts (§3), aligned with the Phase 3 backend LLD and the
   revised A0 record; enforced by import-graph tests.
5. `missingEvent` on inconclusive outcomes (§9, §11.2) — required by both KU goldens.
6. `legacy_failure_type` given a schema home on `PropertyConsistencyRuleTemplate`
   (§5.5, §11.2).
7. Compiled unprovable reason codes cross-checked against adjudicated reason
   assertions in the migration gate (§15.2, §15.3, §27.5).
8. Byte-replay identity defined over the deterministic core; manifest `volatile` block
   excluded from hash and replay (§12.3, §27.3, §30).
9. `withhold_scope` grounded via `RuleBase.required_evidence` + tool-profile-keyed
   `evidence_availability` (§5.5, §5.9, §6.1, §6.2); `entity_state` consumer defined
   (§6.1).
10. Legacy tracking-plan emission specified as a versioned compatibility profile
    (§11.3, §27.3).
11. Adjudication attestations reworded as temporal at-review-time facts with the
    solo-operator residual weakness stated (§14.0).
12. Previously undefined World-Model component contracts frozen (§5.9); scenario/case
    id pattern permitting hyphens (§6.1); journey∩template occurrence intersection
    (§5.5); `defects` non-empty (§6.1); pipeline step 8 decoupled from adjudication
    (§10.1); domain-word scan list extended with the live `library` example (§5.8,
    §24); header/PR plan reconciled with the accepted A0 record (§1 header, §29);
    timing-obligation note (§22).
13. **2026-07-09 code review of the A0 implementation (PR #5):** the blind-review kit
    sanitizes emitted events to `{events}` (the `missing` array named the injected
    answer for all four cases) with a kit-wide content-scan test; symlink/containment
    checks extended to every file the kit ingests; worksheet attestations renamed to
    the temporal §14.0 wording; the three A0 working contracts recorded in §14.0;
    discovery suffix made path-segment-aware; parent-escape errors reported as
    `unsafe_path`, not `missing_file`; `--post-cutover` verification flag added for
    the §21.1 cutover.
