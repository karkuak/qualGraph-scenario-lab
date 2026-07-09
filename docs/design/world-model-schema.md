# World-Model Schema — `retail_commerce`

**Status:** Historical design draft — **superseded by the
[Phase A LLD](../phases/phase-a/design/phase-a-lld.md) §§5–6 (revised 2026-07-09)**.
The LLD's frozen contracts win on any conflict (Phase A HLD §2). This file is retained
for rationale and provenance only; do not implement from it.
**Layer:** Scenario Lab generative pack factory, layer 1 of 5
**Companion:** [ground-truth-compiler.md](ground-truth-compiler.md)

> **Supersession record (2026-07-09 design review).** The Phase A LLD replaces the
> following draft choices; the draft text below is NOT updated to match:
>
> - `supportedByEngine: boolean` → `required_capability` resolved against a pinned
>   `EngineCapabilityManifest` (LLD §5.5). The §3 example's
>   `coupon_consistency: supportedByEngine: false` is **stale**: Phase 2V
>   (`forbidden_event` + property consistency) shipped in the product (#83/#84), so
>   support is manifest-resolved, not assumed absent.
> - `happyPath: string[]` → explicit `path_templates` selected by the intent (LLD §5.4).
> - Journey-level, state-based `forbiddenWhen {whenState, event}` → property-predicate
>   `ForbiddenEventRuleTemplate.when {property, equals}` (LLD §5.5); entity-state context
>   moves to the intent's `entity_state` and seeds trace synthesis only.
> - `EventDef.requiredProperties: string[]` + `piiSensitive?` → typed `properties` with
>   `data_class` (the R4 sensitive-data-exclusion mechanism; LLD §5.3).
> - `Invariant.heldAcross` → `InvariantDef.events / group_by / must_be_present` (LLD §5.4).
> - camelCase serialization → lower snake case (LLD §4).
> - Scenario rule scope: a `ScenarioIntent` now carries `rule_scope` selecting which of
>   the journey's applicable rules this scenario's tracking plan contains (LLD §6.1) —
>   required because the two existing retail packs share one journey but have different
>   committed rule contracts.
> - Known draft-example bugs (uncorrected here): §3's `forbiddenWhen` references state
>   `payment_failed_terminal`, which is not a declared `payment` entity state, and event
>   `order_settled`, which is not defined in `telemetry.events`.

---

## 1. Why this exists

Today a scenario pack is ~40 hand-authored artifact files, and its ground truth is
hand-authored to match. That does not scale to new domains and it leaves the founder
"marking their own homework."

The World-Model inverts the flow. It is a **declarative description of an ecosystem
type** (retail commerce, subscriptions, banking…). From it, plus a small
`ScenarioIntent`, the factory can *generate* the messy evidence AND *derive* the ground
truth — instead of writing both by hand.

```
WorldModel (this doc)            ← the space of what can happen in a domain
  + ScenarioIntent               ← one change + the defect(s) injected
  → Evidence Generators          ← emit messy artifacts (layer 3)
  → Ground-Truth Compiler        ← DERIVE expected findings (companion doc)
```

**Invariant:** QualGraph / the product validator never sees the WorldModel or the
ScenarioIntent. It only sees generated evidence. Ground truth is compiled independently.

Adding a new domain = **one WorldModel file**. The generators, entropy engine,
compiler, and evaluator are all reused.

---

## 2. Schema (normative)

Presented as TypeScript interfaces; the implementation will also emit a JSON Schema
under `scenario-lab/src/schemas/worldModel.schema.json` to match the existing schema
convention.

```ts
export interface WorldModel {
  worldModelId: string;          // "retail_commerce"
  version: string;               // "0.1.0"
  displayName: string;
  description: string;

  segments: CustomerSegment[];
  entities: DomainEntity[];
  telemetry: { events: EventDef[] };
  journeys: JourneyModel[];
  ruleTemplates: RuleTemplate[];
  riskLens: RiskPattern[];
  knownUnknownCatalog: KnownUnknown[];
  toolProfiles: ToolProfile[];
  governance: GovernanceNorms;
}

export interface CustomerSegment {
  id: string;                    // "guest" | "logged_in" | "loyalty" | ...
  label: string;
  requires?: string[];           // other segment ids that must co-hold (e.g. split_tender -> logged_in)
}

export interface DomainEntity {
  id: string;                    // "order" | "payment" | "coupon" | "inventory_hold"
  label: string;
  states: string[];              // e.g. payment: ["initiated","failed","retried","succeeded","settled"]
}

export interface EventDef {
  name: string;                  // canonical event, e.g. "payment_success"
  requiredProperties: string[];  // e.g. ["payment_method","order_id","cart_id"]
  piiSensitive?: boolean;
  notes?: string;
}

export type Criticality = "low" | "medium" | "high";

export interface JourneyModel {
  id: string;                    // "checkout_payment_retry"
  label: string;
  businessCriticality: Criticality;
  segmentsInScope: string[];     // segment ids
  happyPath: string[];           // ordered canonical events (the FSM's nominal run)
  optionalEvents: string[];
  ignoredEvents: string[];
  occurrence: Record<string, { min: number; max: number }>;
  ordering: OrderingRule[];
  invariants: Invariant[];       // property-consistency anchors
  forbiddenWhen: ForbiddenRule[];// per-state forbidden events
  appliesRules: string[];        // ruleTemplate ids instantiated for this journey
}

export interface OrderingRule {
  event: string;
  mustOccurAfter?: string;
  mustOccurBefore?: string;
}

export interface Invariant {
  id: string;                    // "idempotency_key_stable_across_retry"
  label: string;
  property: string;              // "idempotency_key"
  heldAcross: string[];          // events over which the property must be stable
}

export interface ForbiddenRule {
  whenState: string;             // segment id or entity state, e.g. "subscribed"
  event: string;                 // must NOT be emitted in that state
}

export type RuleKind =
  | "expected_sequence"
  | "required_properties"
  | "forbidden_event"
  | "property_consistency";

export interface RuleTemplate {
  id: string;                    // "payment_retry_sequence"
  kind: RuleKind;
  params: Record<string, unknown>; // kind-specific (see §4)
  severityDefault: Criticality;
  /** Honesty flag: false kinds surface as inconclusive/scope_unknown, never faked. */
  supportedByEngine: boolean;
  oracleNotes: string;           // how the compiler derives ground truth for this kind
}

export interface RiskPattern {
  id: string;                    // "coupon_lost_after_retry"
  label: string;
  failureMode: string;
  detectedBy: string;            // ruleTemplate id, or "known_unknown"
}

export interface KnownUnknown {
  id: string;                    // "inventory_hold_reset_on_retry"
  label: string;
  reason: string;                // why it is commonly unmapped / out of scope
}

export interface ToolProfile {
  id: string;                    // "playwright" | "github_actions" | "segment_like" | "snowflake"
  kind: "web_ui" | "ci" | "telemetry" | "warehouse" | "observability";
  evidenceArtifacts: string[];   // which pack files this profile can produce
}

export interface GovernanceNorms {
  defaultMode: "observe" | "advisory" | "review_required";
  roles: Record<string, string>; // role id -> display owner
  waiverPolicy: string;
}
```

---

## 3. `retail_commerce` instance (excerpt)

Faithful to the existing `retail-checkout-payment-retry` pack. Full instance will live at
`scenario-lab/world-models/retail_commerce.yaml`.

```yaml
worldModelId: retail_commerce
version: 0.1.0
displayName: Retail Commerce
description: Cart→checkout→payment→order journeys with coupon, loyalty, inventory, fraud.

segments:
  - { id: guest, label: Guest checkout }
  - { id: logged_in, label: Logged-in customer }
  - { id: loyalty, label: Loyalty member, requires: [logged_in] }
  - { id: coupon_user, label: Coupon applied }
  - { id: split_tender, label: Split tender, requires: [logged_in] }

entities:
  - { id: payment, label: Payment, states: [initiated, failed, retried, succeeded, settled] }
  - { id: order, label: Order, states: [created, confirmed, cancelled] }
  - { id: coupon, label: Coupon, states: [applied, preserved, dropped] }
  - { id: inventory_hold, label: Inventory hold, states: [held, expired, released] }

telemetry:
  events:
    - { name: payment_failed,  requiredProperties: [payment_method, failure_reason, cart_id] }
    - { name: payment_retry,   requiredProperties: [payment_method, retry_count, cart_id] }
    - { name: payment_success, requiredProperties: [payment_method, order_id, cart_id] }
    - { name: order_created,   requiredProperties: [order_id, cart_id] }
    - { name: coupon_applied,  requiredProperties: [coupon_code, cart_id] }

journeys:
  - id: checkout_payment_retry
    label: Checkout payment retry
    businessCriticality: high
    segmentsInScope: [guest, logged_in, loyalty, coupon_user]
    happyPath: [payment_failed, payment_retry, payment_success, order_created]
    optionalEvents: [coupon_applied]
    ignoredEvents: [page_heartbeat]
    occurrence: { payment_retry: { min: 1, max: 3 } }
    ordering:
      - { event: payment_retry, mustOccurAfter: payment_failed, mustOccurBefore: payment_success }
      - { event: order_created, mustOccurAfter: payment_success }
    invariants:
      - id: idempotency_key_stable_across_retry
        label: Idempotency key stable across payment attempts
        property: idempotency_key
        heldAcross: [payment_failed, payment_retry, payment_success]
      - id: coupon_preserved_across_retry
        label: Coupon persists through payment retry
        property: coupon_code
        heldAcross: [coupon_applied, payment_success]
    forbiddenWhen:
      - { whenState: payment_failed_terminal, event: order_settled }  # failed auth must not settle
    appliesRules: [payment_retry_sequence, payment_success_requires_order, coupon_consistency]

ruleTemplates:
  - id: payment_retry_sequence
    kind: expected_sequence
    params: { sequence: [payment_failed, payment_retry, payment_success] }
    severityDefault: high
    supportedByEngine: true
    oracleNotes: subsequence + ordering over the actual trace
  - id: payment_success_requires_order
    kind: expected_sequence
    params: { sequence: [payment_success, order_created] }
    severityDefault: high
    supportedByEngine: true
    oracleNotes: order_created must follow payment_success
  - id: coupon_consistency
    kind: property_consistency
    params: { invariant: coupon_preserved_across_retry }
    severityDefault: high
    supportedByEngine: false          # Phase 2V backlog -> compiles to inconclusive, not faked
    oracleNotes: property stable across heldAcross events

riskLens:
  - { id: coupon_lost_after_retry, label: Coupon lost after retry, failureMode: coupon_code changes across retry, detectedBy: coupon_consistency }
  - { id: payment_success_without_order, label: Payment success without order, failureMode: order_created missing, detectedBy: payment_success_requires_order }
  - { id: duplicate_authorization, label: Duplicate authorization, failureMode: payment_retry emitted > max, detectedBy: payment_retry_sequence }

knownUnknownCatalog:
  - { id: inventory_hold_reset_on_retry, label: Inventory hold reset on retry, reason: hold lifecycle rarely instrumented in checkout tests }
  - { id: fraud_recheck_after_failed_auth, label: Fraud re-evaluation after failed auth, reason: fraud service ownership outside checkout }
  - { id: loyalty_state_after_failed_auth, label: Loyalty persistence after failed auth, reason: loyalty rollback path seldom covered }

toolProfiles:
  - { id: playwright, kind: web_ui, evidenceArtifacts: [tests/playwright-results.json] }
  - { id: github_actions, kind: ci, evidenceArtifacts: [ci/github-actions-run.json, ci/*-junit.xml] }
  - { id: segment_like, kind: telemetry, evidenceArtifacts: [telemetry/tracking-plan.json, telemetry/ci-emitted-events.json, telemetry/production-path-sample.json] }

governance:
  defaultMode: advisory
  roles: { qa_owner: Checkout QA Lead, analytics_owner: Growth Analytics, release_owner: Release Manager }
  waiverPolicy: advisory-only; blocking requires explicit rule promotion
```

---

## 4. Rule-template `params` by kind

| kind | `params` shape | maps to tracking-plan rule |
|---|---|---|
| `expected_sequence` | `{ sequence: string[] }` | `expectedSequence` |
| `required_properties` | `{ event: string, requiredProperties: string[] }` | `ruleType: required_properties` |
| `forbidden_event` | `{ forbiddenEvent: string, forbiddenWhen: {property,value} }` | `forbiddenEvent` + `forbiddenWhen` |
| `property_consistency` | `{ invariant: string }` (ref into `journey.invariants`) | Phase 2V candidate |

`supportedByEngine: false` templates (currently `property_consistency`,
`forbidden_event` variants not yet shipped) compile to `inconclusive` /`scope_unknown`
ground truth — matching how the lab records unsupported rule types honestly today.

---

## 5. Design rules to hold at review

1. **A WorldModel describes a *space*, not a scenario.** Concrete choices (which segment,
   which defect) live in the `ScenarioIntent`, never here.
2. **The WorldModel is the oracle's source of truth.** Journey FSM + rule templates +
   invariants must be complete enough for the Ground-Truth Compiler to *derive* expected
   findings without human authoring.
3. **Honesty over coverage.** `supportedByEngine` must reflect the real product; never
   let the world model imply a rule the validator cannot actually check.
4. **Reusability check.** Anything retail-specific stays in the instance file; anything
   generic stays in the schema. A second domain (`subscription`, `mobile_banking`) must
   be expressible with *no schema change*.

---

## 6. Open questions — all resolved by the Phase A LLD

- ~~Should `JourneyModel` carry variant paths explicitly, or should the compiler derive
  variants from `occurrence` bounds?~~ **Resolved:** explicit `path_templates` selected
  by the intent; occurrence bounds stay obligations (LLD §5.4).
- ~~Where do evidence-profile / partial-observability hints live?~~ **Resolved:**
  capability in the World-Model `tool_profiles`; concrete availability in the intent's
  `evidence_availability`, keyed by tool-profile id (LLD §5.6, §6.1).
- ~~Version rule templates independently or the WorldModel as a whole?~~ **Resolved:**
  both — rule semantics carry `semantics_version`; any change to a model's use of a
  template also bumps the World-Model version (LLD §5.5).
