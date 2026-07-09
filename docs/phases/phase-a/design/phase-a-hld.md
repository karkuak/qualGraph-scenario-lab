# High Level Design — Phase 3 Scenario Lab: Phase A Integrity Foundation

**Status:** Design for approval; no implementation in this document
**Date:** 2026-07-08 · **Revised:** 2026-07-09 (critical-review findings incorporated;
see §23 revision log)
**Product phase:** Phase 3
**Lab phase:** Phase A — Integrity foundation
**Target implementation repository:** `karkuak/qualGraph-scenario-lab` (currently
`/Users/karthik/Documents/QualGraph Scenario Lab`)
**Companion:** [Phase A LLD](phase-a-lld.md)
**Requirements inputs:** Phase 3 strategy v2 and roadmap v2; no separate Phase 3 BRD
**Scenario Lab inputs:** `docs/scenario-lab-strategy.md`,
`docs/design/world-model-schema.md`, and `docs/design/ground-truth-compiler.md` in the
separate Scenario Lab repository

---

## 1. Purpose

Phase A replaces hand-authored deterministic-validation truth with an auditable compile:

```text
versioned World-Model + small ScenarioIntent
  -> deterministic base evidence
  -> separately implemented defect-to-finding assertion
  -> sensitive-data-safe shared reference oracle
  -> derived expected-deterministic-validation artifact
  -> migration and discrimination reports
```

This is the integrity foundation for the later five-layer scenario factory. It does not
implement the full factory, entropy curriculum, held-out corpus gate, or reasoning-skill
suite. It makes one current ground-truth artifact derived rather than authored and proves
that the compile/evaluate harness deterministically catches named, deliberately bad solver
families.

The Scenario Lab remains a proof engine. **Phase A proves determinism, internal
consistency, faithful reproduction of a one-time human-adjudicated baseline, and that the
harness can kill its declared sabotage fixtures.** It does not establish author-independent
ground-truth correctness or general discriminating power: defect mapping and oracle
semantics are authored from the same specification and can share a conceptual error.
Persona-separated author/judge work and OSS-transplant truth remain the first structural
independence mechanisms in Phase C. Phase A also cannot prove customer value, trust,
adoption, or external validity.

## 2. Authority and precedence

On conflict, apply:

1. `docs/product/strategy/qualgraph-strategy-decision-log.md` D1–D14 and R1–R6;
2. Phase 3 strategy v2 and roadmap v2;
3. the completed Product-repository
   `docs/phases/phase-3/design/phase-3-backend-hld.md`, especially §§8, 13.4, 22, and 23;
4. `docs/process/streams-contracts-tracking.md`;
5. Scenario Lab strategy;
6. this HLD and its LLD for Phase A implementation detail; then
7. the earlier World-Model and compiler design drafts, which are historical context
   only — both carry supersession banners and lose every conflict with this HLD/LLD.

This resolves two superseded draft choices:

- **R4:** the reference oracle is shared with the product validator. It is not an
  independent Lab-only reimplementation.
- **R5:** the compiler owns emission of the deterministic evidence paired with truth.
  It does not compile truth from independently hand-edited evidence.

A0 re-reads the pinned backend-HLD revision before freezing cross-repository contracts.
Any later backend-HLD change that affects the shared oracle or eval seam requires explicit
reconciliation and a coordinated contract version change.

## 3. Current baseline

The separate Scenario Lab repository currently has:

- four scenario roots with
  `ground-truth/expected-deterministic-validation.json`;
- two retail roots (`retail-checkout-payment-retry` and the `base/` of
  `retail-checkout-payment-retry-storm`);
- two Kindle Unlimited roots;
- a built-in simulated deterministic validator;
- a black-box `--engine telemetrytest` adapter;
- pack validation, provenance checks, entropy overlays, realism scoring, causal traps,
  and evaluation reports; and
- no World-Model loader, ScenarioIntent schema, compiler, shared oracle, migration gate,
  or discrimination report.

The current expected files are hand-authored. The current scoring also compares only a
subset of outcome fields, which can let a weak solver receive credit for matching a rule
id and status while misclassifying the failure. Phase A tightens this for the
deterministic-validation lane without breaking the legacy aggregate report. Because those
files were not previously rigorously gated, **they are inputs to a one-time correctness
review, not automatically authoritative migration targets**.

## 4. Goals

Phase A shall:

1. freeze a domain-general World-Model schema and create
   `retail_commerce@0.1.0`;
2. represent each migrated scenario as a small, validated ScenarioIntent containing
   injections, never expected answers;
3. compile the deterministic evidence bundle and expected validation together;
4. preserve the current
   `ground-truth/expected-deterministic-validation.json` consumer shape;
5. use a small, pure, versioned shared reference oracle through a redacted
   `OracleProjection`;
6. separately map injected defects to expected obligations and fail compilation when
   that assertion and oracle disagree;
7. archive and independently human-adjudicate every existing deterministic-validation
   truth file before compiler implementation uses it as a migration target;
8. inventory and regenerate every reviewed deterministic-validation target while retaining
   a standing comparison to the frozen hand-authored originals;
9. preserve reviewed legacy semantics through an explicit versioned compatibility
   normalization, not scenario-name conditionals;
10. run one sabotage in A-core and two additional sabotages in A-plus, all consuming only
    public solver inputs;
11. emit a versioned `DiscriminationReport` that describes declared-fixture kill coverage
    without claiming general discrimination;
12. keep all Lab and reasoning output advisory and unable to gate customer CI;
13. pin World-Model, intent, compiler, oracle, capability, solver, and corpus versions in
    every report; and
14. provide the contract seam later reasoning-skill evals consume without changing the
    frozen Phase 3 `ReasoningRecord`.

## 5. Non-goals

Phase A does not:

- generate the other ground-truth artifacts;
- replace all hand-authored evidence files;
- implement the full evidence-generator library;
- implement semantic entropy that changes the correct answer;
- create held-out or blind corpus governance;
- claim author-independent truth or broad discrimination;
- make Scenario Lab a product release gate;
- implement the three Phase 3 reasoning skills;
- change the frozen `ReasoningRecord`;
- allow the product to see World-Models, ScenarioIntents, or hidden truth;
- add a network service;
- introduce customer data into the Lab;
- claim customer value or external validity; or
- reintroduce heavy domain content packs.

## 6. Binding invariants

### 6.1 Trust and authority

- The scenario author writes domain facts and a defect injection, never the expected
  answer. The one-time migration adjudicator is a separate review role and records the
  reviewed baseline outside `ScenarioIntent`.
- Before compiler implementation, a reviewer who had not, at adjudication time, authored
  the oracle or defect-mapping implementation independently adjudicates each legacy
  golden from the committed evidence and rule contract (independence is temporal
  sequencing, not personal identity — §9.6). Expected outcomes live in a separate hidden
  adjudication record, never in `ScenarioIntent`.
- The compiler and oracle are deterministic. No LLM participates.
- The governing posture remains **LLM at the edges, algorithms in the core, humans on
  top**. Phase A needs no fuzzy edge and therefore has no LLM call site.
- Every emitted validation outcome remains non-blocking and human-reviewable.
- A Lab pass is benchmark evidence, not release authority.
- Reasoning evals added later accept and score the stable `ReasoningRecord`; Phase A does
  not wrap deterministic validation in one. Every such later record must retain computed
  confidence and literal `not_allowed_to_gate: true`.

### 6.2 Dependency direction

- `src/reasoning/` never imports Scenario Lab, World-Model, compiler, or hidden-truth
  code.
- The product reasoning runtime remains an in-process package boundary at
  `src/reasoning/`, never a Scenario Lab or network service.
- The product validator never imports a World-Model or ScenarioIntent.
- Scenario Lab may invoke the product black-box or a public test adapter.
- The shared oracle imports only generic oracle contracts. Those live in
  `packages/qe-contracts` (naming per the Phase 3 backend LLD and the revised A0
  record); the Lab-only authoring contracts (World-Model, ScenarioIntent,
  adjudication/migration/report schemas) live inside `scenario-lab/` and are never
  importable by the product or the oracle — so the product's transitive dependency
  closure contains no World-Model or ScenarioIntent code. An import-graph architecture
  test enforces the split.
- App, Lab, filesystem, CLI, and UI code may depend inward on shared contracts; the
  contracts and oracle never depend outward on them.

### 6.3 Evidence ownership

The compiler owns the base deterministic-validation bundle:

- instantiated tracking-plan rules;
- `telemetry/ci-emitted-events.json`;
- `ground-truth/expected-deterministic-validation.json`; and
- provenance and compile-manifest records binding those artifacts.

Other current evidence remains a pack concern in Phase A.

### 6.4 Hidden-truth separation

The solver input contains emitted public evidence and instantiated rules only. It excludes:

- ScenarioIntent;
- defect identifiers;
- defect→finding assertions;
- expected validation;
- oracle results;
- World-Model-only hidden facts; and
- migration golden files.

The evaluator, not the solver or product, reads hidden truth.

Hidden-truth separation binds the **emitted public artifacts**, not only `SolverInput`:
no compiled evidence file may carry a defect-derived field. In particular the legacy
emitted-events wrapper's `missing` array — which names the injected defect in public
evidence and is consumed by nothing in the current runtime — is never emitted by the
compiler. A leak test asserts that no solver-visible artifact encodes defect identity.

### 6.5 Stable output contracts

Phase A preserves the existing expected-validation shape:

```ts
interface ExpectedDeterministicValidation {
  expectedFailures: ExpectedRuleOutcome[];
}
```

Additive provenance and report artifacts live beside it. They are not added to the
existing object.

If a Product or Lab UI later renders a Phase A report, it renders only a schema-validated
artifact. It does not read hidden truth or recompute status, confidence, scores, or
discrimination.

## 7. Scope resolution: retail primary model and full-corpus migration

The current corpus contains retail and KU expected files, while Phase A's primary domain
deliverable is `retail_commerce`. Omitting the KU files would violate the roadmap's
"regenerate every existing file" requirement.

Delivery is staged:

- **A-core vertical slice:** `retail_commerce@0.1.0`, the two retail cases,
  `expected_sequence` plus `required_properties`, and one endpoint-only sabotage. This
  proves the end-to-end compile→oracle→migrate→kill loop before broadening it. The storm
  comparison is explicitly projected to those two rule families; A-core does not claim
  full-file migration because the storm golden also contains a consistency outcome.
  Because the A-core oracle implements only those two rule families, the storm case's
  A-core run uses a **stage-scoped compile** as well as a scoped comparison: only
  in-scope rule families are instantiated, and defects whose targets resolve only to
  out-of-scope rules are recorded as `deferred_defects` in the compile manifest — never
  silently dropped, never an error at a scoped stage (LLD §10.4). The same intent
  recompiles at full scope in A-plus.
- **A-plus completion:** forbidden and consistency semantics, the two KU cases, and two
  additional sabotages. This fulfills the full-corpus roadmap requirement.

The A-plus `subscription_content@0.1.0-migration` model is a minimal fixture reverse-
engineered to reproduce existing KU cases. Its successful execution proves only
**code-level domain agnosticism**—the generic compiler/oracle need no KU conditional. It
does not prove that the authoring model generalizes to a genuinely new domain; that
second-domain repeatability claim remains Phase C.

All four current files must appear in the migration manifest. There is no
`ignored`, `manual`, or silent-skip status for an existing file.

## 8. Target architecture

```text
                        authoring / hidden plane
              +--------------------------------------+
              | WorldModel + ScenarioIntent          |
              | originals + adjudication + manifest  |
              +------------------+-------------------+
                                 |
                                 v
                     +-------------------------+
                     | Phase A compiler        |
                     | validate / resolve      |
                     | synthesize / inject     |
                     | intended-obligations    |
                     +-----+-------------+-----+
                           |             |
             public bundle |             | redacted projection
                           v             v
              +------------------+  +----------------------+
              | SolverInput      |  | shared ref oracle    |
              | rules + evidence |  | pure, bounded        |
              +---------+--------+  +----------+-----------+
                        |                      |
             +----------+----------+           |
             |                     |           |
             v                     v           v
       correct/product       sabotaged       oracle outcomes
          solver              solvers             |
             |                     |               |
             +----------+----------+---------------+
                        v
              +-------------------------+
              | evaluator / judge       |
              | exact outcome scoring   |
              | migration diff          |
              | discrimination report   |
              +-------------------------+
```

There is no LLM and no service boundary in this flow.

## 9. Major components

### 9.1 World-Model registry

Owns schema validation, id/version resolution, referential integrity, and immutable
loading. A World-Model describes a reusable domain space, not one defect or expected
answer.

The retail instance contains:

- segments and prerequisites;
- typed domain entities and states;
- canonical telemetry events with property classifications;
- checkout payment-retry journey paths, occurrence bounds, ordering, optional and ignored
  events;
- required-property, forbidden-event, and property-consistency obligations;
- risk and known-unknown catalogs;
- tool capabilities; and
- advisory governance defaults.

Engine support is resolved from a pinned capability manifest. A stale hand-maintained
boolean cannot silently declare support.
In Phase A the manifest is committed, canonically content-hashed, and hash-pinned in
compile/eval records; it is not cryptographically signed.

### 9.2 ScenarioIntent registry

An intent selects a world, journey, segment/state context, **rule scope**, deterministic
seed, base path, evidence availability, and one or more defect injections.

The rule scope selects which of the journey's applicable rules this scenario's tracking
plan contains — a non-empty subset of `journey.applies_rules`. It exists because the
existing corpus requires it: the two retail packs share one journey but carry different
committed rule contracts (the base pack has a single combined sequence rule; the storm
pack has five separate rules including required-properties and idempotency rules).
Without per-intent scoping, one journey compiles one rule set, the base case inherits
storm-only rules, defect fan-out produces outcomes the base golden does not contain, and
the migration gate structurally fails. Rule scope mirrors the already-decided
capability/availability split: the journey declares which rules *can* apply; the intent
declares which rules *this scenario's contract* contains. A rule scope is domain facts,
never an expected answer.

It cannot contain:

- expected status;
- expected failure type;
- expected rule outcome;
- expected score; or
- prose that the evaluator parses as truth.

### 9.3 Deterministic bundle compiler

The compiler:

1. validates and resolves all inputs;
2. instantiates the intent-scoped applicable rules;
3. synthesizes a nominal trace;
4. requires the nominal trace to satisfy all supported obligations;
5. applies conflict-checked defect injections;
6. separately derives intended obligations from the fixed defect mapping;
7. produces a sensitive-data-safe `OracleProjection`;
8. runs the shared oracle;
9. requires intended and observed normalized outcomes to match;
10. writes the evidence, truth, provenance, and manifest atomically.

One injection may imply multiple outcomes. For example, dropping `payment_retry` affects
both a sequence rule and a required-properties rule. The compiler must model this
fan-out; it cannot use the draft's one-defect→one-finding array index assumption.

A compile may additionally be **stage-scoped** to declared rule families when a
migration stage's oracle semantics are deliberately partial (A-core). Stage scoping
instantiates only in-scope rule families, records defects that reach only out-of-scope
rules as `deferred_defects`, and marks its outputs staging-only. Phase A completion
accepts no stage-scoped compile: every A-plus case compiles at full scope (LLD §10.4).

The compiler also owns the **legacy tracking-plan emission**: each instantiated rule is
rendered into the versioned legacy plan shape the current packs and the black-box
product adapter consume. That mapping is a compatibility profile exactly like the
expected-validation normalizer, and is specified, not improvised (LLD §11.3).

### 9.4 Shared reference oracle

The oracle is a small pure package shared with the product validator. It evaluates generic
obligations over `OracleProjection`; it does not load pack files or product objects.

The projection admits only:

- canonical event name;
- stable ordinal;
- property presence;
- scalar type;
- non-reversible equality class within the obligation;
- pre-evaluated conditional predicate result; and
- explicit unavailability.

No Phase A rule kind carries a timing obligation, so the projection admits no timing
data; timing deltas are a possible future additive extension, not a Phase A field.

Raw values, free text, ids, secrets, unrelated properties, and full payloads are
structurally absent. Missing required projection data yields an inconclusive outcome.
Every inconclusive outcome carries a typed reason code, and that code participates in the
intended-vs.-observed identity. Unsupported capability, deliberately withheld scope,
missing condition data, and projector failure cannot satisfy one another accidentally.

### 9.5 Compatibility normalizer

The shared oracle uses generic product finding semantics. The current Lab artifact has a
coarser legacy taxonomy. A versioned normalizer maps oracle outcomes to
`expected-deterministic-validation.json` v1 semantics.

Examples:

- `missing_required_event` → `missing_event`;
- missing carrier event for a `required_properties` obligation → `schema_mismatch` plus
  `missingEvent`;
- `inconsistent_property_value` for the legacy idempotency rule →
  `schema_mismatch`;
- unprovable capability/scope → `inconclusive/scope_unknown`; and
- unprovable capability/scope on a rule that names a specific required event →
  `inconclusive/scope_unknown` **plus `missingEvent`** — both existing KU goldens carry
  `missingEvent` on inconclusive outcomes, so the normalizer must be able to attach the
  rule's subject event to an inconclusive result (LLD §11.2).

This compatibility behavior is selected by a schema/normalizer version, never by scenario
id or domain.

### 9.6 Migration harness

Before compiler implementation, the migration-preparation workflow:

1. copies each current hand-authored golden into an immutable
   `migration/original-goldens/` archive;
2. content-hashes the source and archive;
3. has a reviewer who **had not, at adjudication time, authored** the oracle/mapping
   implementation derive the correct finding from the rule and public evidence without
   first viewing the original golden and without viewing compiler/oracle output;
4. records `confirmed | corrected` plus rationale and evidence references in a
   `GoldenAdjudicationRecord`, including the intended reason for every inconclusive
   outcome; and
5. freezes the adjudicated target. A correction is explicit review evidence, not a
   compiler-driven rewrite.

Adjudication independence is **temporal, not personal**: with a solo operator, the same
person may later author the oracle and mapping, and also authored the original goldens —
so the blind first pass is memory-blind at best. The sequencing (adjudicate before any
implementation exists) is the real mechanism, the attestations are worded as
at-review-time facts (LLD §14.0), and this residual weakness is part of why Phase A
claims faithful reproduction of a human-adjudicated baseline, never author-independent
truth (§1).

The adjudicator derives outcomes from the **pack's committed rule contract**. Where that
legacy contract differs from the World-Model rule set (the retail base pack's single
combined rule), the intent's rule scope (§9.2) keeps the compiled rule set aligned with
the contract the adjudicator reviewed — adjudicated truth and compiled truth must be
bound to the same rules.

The migration harness then compiles each manifest entry into a temporary output, validates
it, canonicalizes the expected artifact, and compares it with:

- the adjudicated migration target (the correctness-reviewed gate); and
- the frozen original (a permanent independent historical comparison).

It reports:

- exact semantic match to the adjudicated target;
- match or adjudication-approved divergence from the frozen original;
- field-level diff;
- emitted-evidence diff;
- pinned versions and input hashes;
- provenance validation; and
- an explicit result for every manifest entry.

Normal checking never overwrites originals or adjudicated targets. Updating either requires
a new superseding adjudication record with a human reviewer and rationale; compiler output
alone can never authorize an update.

### 9.7 Discrimination harness

The harness runs the same `SolverInput` through:

- the oracle-replay control;
- the selected real/product solver when requested; and
- three deterministic sabotaged solvers.

Phase A sabotage families are:

1. **endpoint-only sequence** — checks only the first and last expected events, ignoring
   missing interior events, ordering, occurrence, properties, forbidden, and consistency
   obligations;
2. **unsupported-as-pass** — converts unprovable/inconclusive outcomes to pass, testing
   false confidence; and
3. **positive-rules-only** — ignores forbidden and cross-event consistency rules.

Sabotage ids and versions are pinned. Each sabotage is intentionally small and reviewable.
It consumes no hidden truth.

The oracle-replay control calls the same oracle used during compilation. Exact replay
therefore proves serialization, projection sufficiency, and deterministic plumbing only.
It is not an independent correctness result.

## 10. Data and contract flow

### 10.1 Authoring contracts

- `WorldModel@1`
- `ScenarioIntent@1`
- `EngineCapabilityManifest@1`
- `GoldenAdjudicationRecord@1`
- `MigrationManifest@1`

### 10.2 Compile contracts

- `RuleInstance@1`
- `SyntheticTrace@1`
- `OracleProjection@1`
- `OracleOutcome@1`
- `CompileManifest@1`

### 10.3 Existing compatibility contracts

- legacy `telemetry/tracking-plan.json`;
- legacy `telemetry/ci-emitted-events.json`;
- legacy `ground-truth/expected-deterministic-validation.json`; and
- existing pack loader/evaluator input.

### 10.4 Evaluation contracts

- `SolverInput@1`
- `SolverOutput@1`
- `DeterministicCaseScore@1`
- `MigrationReport@1`
- `DiscriminationReport@1`

Every contract has a schema id and major version. Changes are additive by default;
breaking changes require coordinated Product/Lab updates.

## 11. Evidence, entropy, and determinism

The base compiler output is deterministic for identical versioned inputs and seed.

Post-compile entropy is split into:

- **non-semantic entropy:** timestamps, irrelevant extra events, formatting, ordering of
  unrelated artifacts, and other perturbations proven not to change an obligation; and
- **semantic mutation:** dropping, reordering, duplicating, or changing an obligated event
  or property.

Only non-semantic entropy may be applied while truth remains fixed. Any semantic mutation
must be represented as a ScenarioIntent defect and recompiled. Phase A rejects an entropy
operation whose declared effect may change oracle output without recompilation.

This prevents the evidence/truth drift that R5 is intended to eliminate.

## 12. Migration acceptance model

The Phase A migration matrix is:

| Stage | Existing root | Domain model | Required result |
|---|---|---|---|
| A-core | `retail-checkout-payment-retry` | `retail_commerce@0.1.0` | exact full match to adjudicated target |
| A-core | `retail-checkout-payment-retry-storm/base` | `retail_commerce@0.1.0` | exact sequence/properties projection from a stage-scoped compile (§7, LLD §10.4); consistency explicitly pending |
| A-plus | both retail roots | `retail_commerce@0.1.0` | exact unfiltered match to adjudicated target |
| A-plus | `kindle-unlimited-bookshelf-weblab-symphony` | `subscription_content@0.1.0-migration` | exact unfiltered match to adjudicated target |
| A-plus | `kindle-unlimited-bookshelf-entitlement-experiment-drift` | `subscription_content@0.1.0-migration` | exact unfiltered match to adjudicated target |

The manifest is completeness-checked against repository discovery. A new committed
expected file without a manifest entry fails the migration gate.

Semantic equality to the adjudicated target is the gate because JSON whitespace and
object-key order have no meaning. Stable generated bytes are also regression-checked, but
they never replace the standing comparison to the archived hand-authored original.
Where adjudication corrected an original error, the report requires the exact approved
diff on every run.

## 13. Discrimination metrics and gates

For case `c` and solver `s`, exact deterministic score is based on normalized outcome
identity:

```text
identity = ruleId + status + failureType + relevant detail + unprovableReasonCode?
precision = matched / actual
recall    = matched / expected
exact     = 1 only when there are no missed or extra outcomes
```

A sabotage is **killed** by a case when:

- the case is declared applicable to that sabotage;
- oracle replay is exact; and
- the sabotage output is not exact.

Exactness is the only Phase A kill criterion; there is no score threshold. Empirically
calibrated thresholds belong to the later held-out/adversarial corpus phases.

Reports include:

```text
declaredPairKillCoverage = killed applicable case/sabotage pairs / all applicable pairs
caseSabotageCoverage     = killed applicable sabotages / applicable sabotages
solverKillRate           = cases killing sabotage / applicable cases
```

Phase A gates:

- oracle replay exact on every migration case as a plumbing/determinism check;
- every case kills at least one applicable sabotage;
- every sabotage is killed by at least one case;
- no expected applicable pair is silently skipped; and
- declared-pair kill coverage is `1.0` for the deliberately selected Phase A
  matrix.

This gate proves the harness is wired and each declared sabotage family is catchable. It
does **not** establish broad `discriminationPower` against unanticipated solver weaknesses.
That requires diverse/adversarial solvers, held-out cases, and empirically calibrated
thresholds in later Lab phases. Product-engine results are reported separately and do not
alter migration truth.

Real-product parity is thin in this phase: A-core exercises sequence and required-property
paths through the current black-box adapter; A-plus forbidden/consistency cases remain
adapter-gap diagnostics until that adapter maps the shipped Phase 2V capabilities. Phase A
must not claim full product parity.

## 14. Security and privacy

### 14.1 Synthetic-only input

Phase A World-Models, intents, defaults, and generated evidence contain synthetic values
only. Production evidence is never copied into the Lab.

### 14.2 Sensitive-data exclusion

Property metadata classifies each property as:

- `public_enum`;
- `opaque_identifier`;
- `sensitive`;
- `secret_forbidden`; or
- `not_needed`.

The projector allows only obligation-required metadata. `secret_forbidden` fails
projection. Sensitive equality is represented by encounter-order equality classes, not a
hash of the raw value. Conditional comparisons become `matched | not_matched |
unprovable` before entering the oracle.

### 14.3 Filesystem and process

- Compilation stages under a controlled output root.
- Relative paths are normalized and containment-checked.
- Symlink escapes are rejected.
- Writes use temp-directory plus atomic rename.
- Existing goldens are immutable during check mode.
- External engines receive only `SolverInput`.
- Subprocess time and output are bounded.

## 15. Repository topology

The preferred code topology remains the planned monorepo/workspace before R4 lands,
with the package naming and content split recorded in the revised A0 decision:

```text
packages/qe-contracts/       # generic oracle + eval contracts only
packages/reference-oracle/
src/                         # product
scenario-lab/                # includes the Lab-only authoring contracts
ui/
```

`qe-contracts` matches the Phase 3 backend LLD's name for this package; the earlier
`packages/contracts` (this HLD's draft) and `packages/scenario-contracts` (LLD draft)
names are superseded. World-Model and ScenarioIntent contracts stay inside
`scenario-lab/` so the oracle and product cannot even transitively depend on them
(§6.2).

If the Lab deliberately remains separately published, Phase A may proceed only with:

- pinned `qe-contracts` and `reference-oracle` packages;
- identical package versions in both repositories;
- atomic coordinated PRs for breaking changes; and
- a compatibility test proving both consumers use the same oracle version.

Copying oracle source between repositories is not allowed.

## 16. Delivery cuts

### A0 — Contract and topology freeze

- approve HLD and LLD;
- archive and hash all four originals;
- complete independent human adjudication for all four cases before oracle/compiler
  implementation;
- choose monorepo or pinned-package fallback, recording the `qe-contracts` /
  Lab-authoring-contracts package split (§6.2, §15);
- reconcile the current Product backend HLD revision;
- freeze only the A-core schema slices (including intent `rule_scope` and the
  stage-scoped compile fields), oracle package boundary, and legacy normalizer plus
  tracking-plan emission profile;
- capture the four-entry migration inventory.

### A-core — Vertical integrity slice

- retail World-Model and two retail intents (each with its own rule scope matching its
  pack's committed contract);
- `expected_sequence` and `required_properties` oracle/projection semantics;
- compiler, evidence/truth emission (including legacy tracking-plan emission), and
  adjudicated/original comparison;
- rule-family-scoped storm compile and comparison with the deferred consistency outcome
  and deferred defects explicit;
- endpoint-only sabotage and exact scorer;
- two-case migration and sabotage-coverage report.

This is the first executable milestone. It proves the complete loop before the KU and
remaining rule-family breadth is added. Once A-core freezes the generic eval seam, backend
reasoning-skill work may proceed in parallel with A-plus; each skill still cannot merge
without its own accuracy, overclaim, and sabotage eval case.
A-core outputs remain staging artifacts; it does not replace the storm pack's committed
full golden.

### A-plus — Full Phase A completion

- forbidden and property-consistency oracle/projection semantics;
- minimal KU migration fixture and two KU intents;
- unsupported-as-pass and positive-rules-only sabotages;
- discovery-complete four-case manifest;
- exact semantic comparison to every adjudicated target plus standing original comparison;
- current Lab report integration and CI command.

## 17. Quality strategy

Required test classes:

- schema positive/negative and unknown-field tests;
- cross-reference and version tests;
- pure compiler unit tests for every defect kind;
- adjudication completeness, reviewer separation, source/archive hash, and approved-diff
  tests;
- baseline-pass and defect-fan-out tests;
- oracle table tests and product parity tests;
- projection privacy/property tests proving forbidden values cannot appear;
- deterministic replay and stable serialization tests;
- migration tests for every manifest entry;
- discovery tests rejecting unlisted expected files;
- sabotage isolation tests proving no hidden-truth access;
- discrimination metric tests;
- path-containment and atomic-write tests; and
- full `typecheck · test · build`.

No LLM test is required because Phase A contains no LLM call.

## 18. Acceptance criteria

Phase A is complete only when:

1. All four original goldens are immutable, content-hashed, and have complete independent
   `GoldenAdjudicationRecord`s before compiler/oracle implementation.
2. Each adjudication confirms or explicitly corrects the intended outcome from public
   evidence and rules in a blind first pass, with rationale, evidence refs, and a reviewed
   reason for every inconclusive outcome.
3. `retail_commerce@0.1.0` validates and expresses both retail migration cases.
4. A-core completes the two-case sequence/properties compile→migrate→kill vertical slice,
   with the storm's deferred consistency outcome explicit and never counted as matched.
5. The minimal KU migration model validates with no schema or compiler code change,
   proving code-level domain agnosticism only.
6. All four current expected-validation files are discovered and represented in the
   manifest.
7. The compiler emits tracking rules, CI events, expected validation, provenance, and a
   compile manifest from World-Model + ScenarioIntent.
8. The human-authored intent contains no expected outcome fields.
9. Nominal traces pass the oracle before injection.
10. Intended defect obligations exactly match shared-oracle outcomes, including exact
    unprovable `reason_code`, after injection — and every compiled unprovable
    `reason_code` equals the adjudication's reviewed `unprovable_reason_assertion` for
    that rule (the reason discipline survives legacy normalization).
11. All four cases regenerate to exact semantic equality with adjudicated targets.
12. Every run also matches the frozen original or an exact, approved adjudication diff.
13. Repeated compilation is byte-identical for identical inputs and seed, excluding only
    the compile manifest's declared volatile block (timestamp); the deterministic
    content core is byte-identical without exception.
14. The safe projection contains no raw sensitive values or unrelated properties.
15. Unavailable required projection data becomes inconclusive, never pass or fabricated
    failure.
15a. No emitted public evidence artifact carries a defect-derived field; in particular
    generated bundles never contain the legacy `missing` array.
16. Oracle replay is exact on each case and is labeled only as a plumbing/determinism
    check.
17. Every Phase A case kills at least one declared sabotage and every declared sabotage is
    killed; declared-pair kill coverage is `1.0`.
18. Reports state that broad discrimination and author-independent truth are not
    established in Phase A.
19. The product and Lab pin the same shared-oracle version.
20. Product code never receives World-Model, intent, or hidden truth.
21. All outputs remain advisory/non-blocking and cannot change customer CI exit behavior.
22. Scenario Lab proof is labeled as internal consistency/regression/harness proof, not
    customer value, external validity, or general benchmark discrimination.
23. Scenario Lab CI passes `typecheck · test · build`.

## 19. Traceability

| Requirement / decision | Phase A design response |
|---|---|
| D1 — Lab is bridge, not customer proof | §§1, 5, 18 |
| D2 — integrity layers first | compiler + World-Model are Phase A core |
| D3 — anti-self-marking | pre-compiler human adjudication + archived originals; structural independence remains Phase C |
| D4 — discrimination north star | Phase A proves named-sabotage harness coverage; held-out/adversarial power remains later |
| D5–D9 — skills/runtime boundary | hidden-truth and dependency separation; no runtime import |
| D11 — algorithms need a proving case | generic eval seam; later skill cases consume it |
| D12 — LLM at edges | no LLM in Phase A compiler, oracle, migration, or scoring |
| D13 — docs before code | A0 approval gate |
| R4 — shared oracle + data exclusion | §§9.4, 14, 15 |
| R5 — compiler owns evidence emission | §§6.3, 9.3 |
| Roadmap §3.3 migration | every current file in the complete manifest |
| Roadmap §3.3 discrimination | staged one-then-three sabotage fixtures + honestly bounded report |
| Roadmap second-domain seed | minimal KU fixture proves code-level domain agnosticism; authoring generalization remains Phase C |
| Streams contract | Lab owns cases/truth/reports; runtime owns generic eval contracts |

## 20. Key decisions

1. Phase A is staged A-core then A-plus so the retail vertical loop lands before KU/rule
   breadth.
2. The compiler emits the deterministic evidence/truth pair.
3. Semantic entropy cannot mutate an already-compiled answer.
4. The oracle is shared per R4. Defect mapping is a separate implementation check, not an
   author-independent conceptual oracle.
5. Raw property values are excluded through a structurally narrow projection.
6. Legacy expected-validation shape is preserved through a versioned normalizer.
7. Originals are archived permanently; adjudicated targets, not unchecked goldens, gate
   migration.
8. Exact outcome scoring measures declared sabotage-fixture coverage, not broad
   discrimination.
9. Sabotaged solvers never receive hidden truth.
10. Product-engine performance and benchmark discrimination are reported separately.

## 21. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Shared oracle repeats a product bug | pre-compiler human adjudication, permanent original comparison, separate mapping, simple table semantics; structural independence in Phase C |
| Compiler marks its own homework | intent cannot contain answer; adjudicated baseline is frozen before implementation; mapping/oracle agreement is labeled internal consistency |
| Evidence and truth drift | compiler owns both; atomic content-bound emission |
| World-Model becomes a content pack | facts/constraints only; reasoning stays in runtime |
| Support flag becomes stale | pinned capability manifest resolves support |
| Sensitive values leak into oracle | narrow projection, equality classes, forbidden-property test |
| Aggregate score hides wrong failure class | exact identity scoring |
| KU logic contaminates retail/runtime | separate model; zero domain conditionals in code |
| Entropy changes answer silently | semantic mutations require recompilation |
| Golden update launders behavior change | immutable original archive, independent adjudication, exact approved-diff check, superseding human review required |
| Sabotage coverage is mistaken for general discrimination | report calls it declared-fixture kill coverage; broad power deferred to adversarial/held-out corpus |
| Lab success presented as adoption | proof boundary in reports and acceptance |
| Solo operator: adjudicator later authors the implementation and authored the originals | temporal attestation wording (at-review-time facts), adjudicate-before-implement sequencing, residual weakness stated in §9.6 and the proof boundary |
| Compiled rule set drifts from the contract the adjudicator reviewed | intent `rule_scope` binds the compiled rules to the pack's committed contract (§9.2, §9.6) |
| Defect identity leaks through emitted evidence | no defect-derived fields in public artifacts; `missing` array never emitted; leak test (§6.4) |

## 22. HLD exit

Approval of this HLD authorizes the Phase A LLD to freeze implementation contracts and
file layout. It does not authorize code. Code starts only after both design documents are
approved and the repository-topology choice in A0 is recorded.

## 23. Revision log — 2026-07-09 critical review

All findings of the 2026-07-09 Phase A design review are incorporated:

1. **Intent rule scope** (blocking): `ScenarioIntent` gains `rule_scope` so the two
   retail packs — which share one journey but have different committed rule contracts —
   can both be reproduced, and adjudicated truth stays bound to the rules the
   adjudicator reviewed (§9.2, §9.6, LLD §6.1/§7.1).
2. **Stage-scoped compile** (blocking): A-core compiles the storm case scoped to its
   declared rule families with explicit `deferred_defects`; A-plus recompiles at full
   scope (§7, §9.3, LLD §10.4).
3. **`missing`-array leak** (blocking): generated evidence never carries defect-derived
   fields; the unconsumed legacy `missing` array is dropped from compiled bundles
   (§6.4, AC 15a, LLD §2/§12.1).
4. **Package split/naming** (blocking): generic oracle/eval contracts live in
   `packages/qe-contracts` (per the Phase 3 backend LLD); authoring contracts stay
   Lab-side; A0 record revised to match (§6.2, §15).
5. **Precedence fix** (blocking): this HLD/LLD now outrank the superseded design
   drafts; both drafts carry supersession banners (§2).
6. `missingEvent` on inconclusive outcomes added to the normalizer (§9.5, LLD §11.2) —
   required by both KU goldens.
7. `legacy_failure_type` given a schema home on the consistency rule template
   (LLD §5.5/§11.2).
8. Compiled unprovable reason codes are cross-checked against adjudicated reason
   assertions in the migration gate (AC 10, LLD §15.3).
9. Byte-replay identity defined over the deterministic core, excluding the manifest's
   volatile block (AC 13, LLD §12.3).
10. Kill definition unified on exactness; the undefined "case threshold" removed (§13).
11. `withhold_scope` grounded via `required_evidence` on rule templates and
    tool-profile-keyed `evidence_availability`; `entity_state` given a defined consumer
    (LLD §5.5/§6.1/§6.2).
12. Legacy tracking-plan emission specified as a versioned compatibility profile
    (§9.3, LLD §11.3).
13. Adjudication attestations reworded as temporal (at-review-time) facts with the solo
    residual weakness stated (§9.6, §21, LLD §14.0).
14. Minor: scenario/case id pattern permitting hyphens; previously undefined
    World-Model component contracts defined; timing-delta projection ghost removed and
    equality-class scope aligned per-obligation (§9.4); occurrence-bound merge
    semantics; generic pipeline wording decoupled from adjudication; LLD header/PR plan
    reconciled with the accepted A0 record; domain-word scan list extended
    (`library`, `weblab`, `symphony`); `defects` non-empty rule.
