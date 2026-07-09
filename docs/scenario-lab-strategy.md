# QualGraph Scenario Lab — Build, Develop & Scale Strategy

**Status:** Strategy (working)
**Owner:** QualGraph / Scenario Lab
**Companion designs:** [design/world-model-schema.md](design/world-model-schema.md) ·
[design/ground-truth-compiler.md](design/ground-truth-compiler.md)
**Phase A implementation design:** [HLD](phases/phase-a/design/phase-a-hld.md) ·
[LLD](phases/phase-a/design/phase-a-lld.md)
**Related (product repo):** `docs/architecture/llm-boundary-spec.md`,
`docs/architecture/reasoning-skills/`

---

## 1. Strategic role — and its honest boundary

The Scenario Lab is the **proving ground, regression benchmark, and eval substrate** for
QualGraph *before and alongside* real customers. It exists to answer: can QualGraph reason
over messy enterprise evidence, stay bounded, and not overclaim — measured, repeatable, and
before a customer is on the line.

It plays five strategic roles:

1. **Design-partner surrogate** — de-risks the "no customer yet" gap so product work can
   proceed against realistic evidence disorder.
2. **Product regression benchmark** — every QualGraph change runs against the corpus.
3. **Reasoning-skill eval substrate** — each reasoning skill (PPR impact, VoI sufficiency,
   t-wise audit, sequence alignment…) binds to Scenario Lab cases as its test bed.
4. **Controlled demo asset** — the best packs become safe, reproducible customer demos.
5. **Curriculum** — a difficulty ladder that stress-tests robustness, not just correctness.

**The boundary that governs the entire strategy.** Synthetic data — because we author both
the evidence and the ground truth — can robustly prove three things and cannot prove a
fourth:

| Provable with synthetic | NOT provable with synthetic |
|---|---|
| **Capability** — can it connect the dots at all | **Customer value** — does a real team decide better |
| **Regression safety** — did a change make it worse | **Trust / adoption** — will a human rely on it |
| **Overclaim resistance** — does it stay bounded under mess | **External validity** — does lab success predict field success |

Every design choice below exists to **maximize the three** and to **structurally shrink the
gap** on the fourth. The Scenario Lab is a bridge to customers, not a substitute for them.

---

## 2. Strategic principles (non-negotiables)

1. **Mimic evidence disorder, not applications.** We build realistic *evidence ecosystems*
   (tickets, PRs, CI, telemetry, incidents, waivers), never fake apps.
2. **Ground truth is derived, not authored.** Hand-authored answers = marking our own
   homework. Ground truth is compiled from a declared injection (see §5).
3. **Realism is grounded in real distributions.** Messiness patterns come from source
   capsules (real public datasets), not from imagination.
4. **A benchmark is only as good as its discrimination.** A suite everything passes is
   worthless; every pack must be able to *fail* a bad QualGraph (see §6).
5. **Honesty over coverage.** Unsupported rule types compile to `inconclusive`, never faked.
6. **The lab co-evolves with the product,** and is versioned like the product.
7. **Guard against Goodhart.** The product must not overfit the lab; hold packs out (see §5).

---

## 3. What exists today (honest inventory)

Already strong and worth building on, not replacing:

- **Scenario packs** across two domains (retail checkout, KU) with full evidence ecosystems.
- **Separated ground truth** — causal graphs with root cause, direct vs. *misleading*
  evidence, known unknowns, and `unsupportedClaimTraps` (the overclaim oracle).
- **Source capsules** (BugSwarm, iDoFT, KillBill, Saleor, Snowplow…) with a
  `pattern_extract_then_synthesize` reuse policy and per-artifact provenance.
- **Entropy profiles** (timestamp skew, flaky rate, schema drift, governance contradiction…).
- **Realism scorer**, guardrail checks (bounded language, unsupported claim, deterministic
  gate), and a **`--engine telemetrytest` adapter** that runs the real product black-box.

Gaps this strategy closes: packs are **hand-authored** (doesn't scale, self-marking); the
realism scorer measures inputs but not **discrimination**; entropy is fixed-rate not a
**curriculum**; independence from the author is limited.

---

## 4. Core build thesis — the generative pack factory

Move from hand-authored packs to a **five-layer factory**. A new scenario becomes a short
`ScenarioIntent`; a new domain becomes one `WorldModel`. Everything else is reused.

```
1. World-Model        declarative ecosystem type (entities, journeys, rules, risks)   [design doc]
2. Scenario Intent    one change + the injected defect(s) + hidden truths
3. Evidence Generators per-source-type emitters (jira/git/ci/telemetry/obs/flags/incidents)
4. Entropy Engine     perturbation as a sampled difficulty curriculum (post-compile)
5. Ground-Truth       DERIVE expected artifacts from World-Model + Intent               [design doc]
   Compiler
```

Design already drafted for layers 1 and 5 (World-Model schema; Ground-Truth Compiler for
the deterministic-validation artifact). Build order deliberately does the **integrity
layers first** (1 + 5) so nothing downstream depends on hand-authored truth.

Two pack *types* coexist:

- **Generated packs** — World-Model + Intent → evidence + derived truth. Scales volume and
  domains cheaply.
- **OSS-transplant packs** — a real merged bug-fix PR (Saleor, KillBill, BugSwarm) provides
  real evidence with **independent** ground truth (the real fix). The strongest
  anti-self-marking anchor; make it a first-class pack type.

---

## 5. The integrity spine — anti-self-marking + anti-overfitting

This is the differentiator. Two distinct risks, addressed explicitly.

### 5.1 Self-marking (author == judge)

Three mechanisms, in increasing strength:

1. **Ground-truth-first compilation** — the injected defect *is* the truth; the compiler
   translates it to expected findings via a fixed table and cross-checks its reference
   oracle (see the compiler design). The human authors the *intent*, never the *answer*.
2. **Persona separation** — an Adversary/Author process builds the world and hides truth;
   the Solver is QualGraph; an independent Judge scores against hidden truth. Different
   prompts/models for author vs. judge reduce correlated blind spots.
3. **Real-substrate transplant** — OSS packs where ground truth was authored by reality, not
   by us.

### 5.2 Overfitting / Goodhart (product tuned to pass the lab, not to be good)

Because the product is *developed against* the lab, the lab can become a training set.
Manage it like train/test hygiene:

| Corpus tier | Who sees it during dev | Use |
|---|---|---|
| **Development packs** | product team iterates freely | build & debug skills |
| **Held-out evaluation packs** | never seen during dev | release gating only |
| **Blind/adversarial packs** | authored by separate persona/process | periodic integrity audit |

Rotate held-out packs over time. The *ultimate* overfitting check is external validity
(§6.2) once customers exist. Until then, the held-out tier is the guard.

---

## 6. What "good" means — the two hard metrics

Correctness (precision/recall vs. ground truth) is table stakes. The two metrics that
actually determine whether the lab is worth anything:

### 6.1 Discrimination power (buildable now)

Can a pack *separate* a good QualGraph from a bad one? Operationalize by running
deliberately-sabotaged solver variants (one that ignores known-unknowns, one that
overclaims, one that only does 1-hop impact) and confirming each pack's score **drops** for
them. Track `discriminationPower` alongside `realismScore`. **A pack that cannot fail a bad
solver is removed or hardened.** This is the single most under-weighted metric today.

### 6.2 External validity (the north star, provable only with customers)

Does passing the lab predict real-world behavior? Cannot be measured pre-customer. The
strategy *pre-commits* to measuring it the moment a design partner exists: for each real
change, compare QualGraph's field output against the lab's prediction pattern, and feed
divergences back as new packs. This is what eventually retires the synthetic-proof caveat.

---

## 7. Development strategy — co-evolution with the product

The lab is a **living benchmark**, not a fixed dataset. It grows through three loops:

1. **Skill-gated development.** Every new reasoning skill ships with ≥1 Scenario Lab eval
   case (accuracy *and* discrimination) **before merge**. No case, no skill. This makes the
   lab the definition-of-done for the reasoning runtime.
2. **Escaped-defect → regression pack.** Any bug found in QualGraph (in dev, demo, or later
   in the field) becomes a permanent regression pack. The corpus is a ratchet.
3. **Difficulty curriculum.** Each scenario exists at graded entropy bands (easy → medium →
   adversarial), so we track accuracy *and* false-confidence rate as a **curve** over
   difficulty. A robust product degrades gracefully (lowers confidence, surfaces unknowns);
   a fragile one overclaims. The curve is a better trust signal than any single pass/fail.

Cadence: the lab runs on every product PR (fast dev tier) and full corpus on release
(held-out tier). It follows the same branch/PR/green-gate process as the product repo.

---

## 8. Scaling strategy — five axes

Scale deliberately along five independent axes; do **not** conflate "more packs" with
"better."

| Axis | How it scales | Guardrail |
|---|---|---|
| **Domains** | new `WorldModel` files: retail → subscription/KU → pinpad → banking → healthcare | a new domain must need **zero schema change** (reuse test) |
| **Difficulty** | entropy curriculum bands per scenario | curve must stay monotonic; graceful degradation |
| **Rule/skill coverage** | new rule templates + skill eval cases | `supportedByEngine` honesty; no faked findings |
| **Volume** | generative factory makes packs cheap | every pack must pass `discriminationPower` |
| **Independence** | more OSS-transplant + persona-authored packs | licensing via source-capsule reuse policy |

**Domain-repeatability is the scaling proof**, mirroring the product thesis: *same
generators + same compiler + same entropy engine + different World-Model = a working new
domain*. The goal is not many domains; it's proving the second domain costs a World-Model,
not a rebuild.

**Sequencing of domains** should track the product's own domain roadmap: retail (anchor) →
subscription/KU (already seeded, forbidden-event fit) → pinpad/banking (deterministic
lifecycle, higher stakes) later. Don't scale domains ahead of the product's ability to
reason about them.

---

## 9. Product integration — the lab as a regression gate

- **CI binding.** The `--engine <product>` adapter runs the real product black-box against
  packs. Wire `run-all --engine` into the product repo's CI as a **regression gate** on the
  held-out tier. A drop in accuracy or a rise in false-confidence blocks release.
- **Contract stability.** The `phase2-output/` artifact contract is the seam; the lab
  consumes validated artifacts. Keep it stable so the lab and product evolve independently.
- **Honest real-vs-aspirational reporting.** Reports must keep distinguishing what the
  product does *today* (deterministic validation) from simulated/aspirational steps
  (impact, RCA), exactly as the adapter already does.

---

## 10. Governance & process

- **Versioning.** World-Models, rule templates, and the corpus are semver'd. A decision/
  eval record pins which World-Model + oracle + entropy versions produced a result (audit).
- **Provenance & licensing.** Every artifact keeps its `.provenance.json` (seed sources,
  synthetic edits, `redistributionSafe`). Source capsules carry reuse policy and
  redistribution risk. This is a **legal prerequisite** for demos and any future sharing —
  treat it as non-optional.
- **Authoring workflow.** Generated packs are reviewed for realism + discrimination; OSS
  transplants for sanitization + license. Same branch/PR/green-gate runbook as the product.
- **Ownership.** A named owner for the corpus integrity (discrimination, held-out hygiene)
  and one for domain fidelity (World-Model correctness). These are different skills.

---

## 11. Phased roadmap

Integrity layers first; scale last.

### Phase A — Integrity foundation (now)
- Extract the first `WorldModel` (`retail_commerce`) from the existing retail pack.
- Build the Ground-Truth Compiler for **one** artifact (deterministic-validation).
- **Migration test:** regenerate every existing `expected-deterministic-validation.json`
  from World-Model + Intent and diff against the hand-authored version.
- Add `discriminationPower` (2–3 sabotaged solver variants).
- **Exit:** one artifact's ground truth is derived, not authored, and reproduces today's packs.

### Phase B — Full factory for one domain
- Compilers for the remaining ground-truth artifacts (impact draft, failure clusters).
- Evidence generators per source-type; entropy engine as a post-compile difficulty curriculum.
- **Exit:** a new retail scenario is authored as a `ScenarioIntent`, not 40 files, and its
  difficulty/false-confidence curve is reported.

### Phase C — Independence + second domain
- First `oss_transplant` pack (Saleor or BugSwarm) with independent ground truth.
- Persona-separated generation (author ≠ judge).
- Second `WorldModel` (subscription/KU) — proves reuse with **no schema change**.
- **Exit:** two domains from the same factory; ≥1 pack with author-independent truth.

### Phase D — Product-coupled benchmark
- Held-out vs. development corpus split; rotation policy.
- `run-all --engine` wired as a product-CI **release gate**.
- Each shipped reasoning skill bound to lab eval cases.
- **Exit:** the lab gates product releases and defines skill done-ness.

### Phase E — Scale + external validity
- Broaden domains/difficulty/volume under the §8 guardrails.
- On first design partner: stand up the **external-validity loop** (§6.2) — compare field
  outcomes to lab predictions, convert divergences into packs.
- **Exit:** lab predictions demonstrably track (or are corrected toward) field behavior.

---

## 12. Metrics & success criteria

**North star:** *lab success predicts field behavior* (external validity — measurable only
in Phase E).

Leading indicators (buildable now):

- **Discrimination power** — % of packs that fail each sabotaged solver variant.
- **Ground-truth derivation coverage** — % of ground-truth artifacts compiled vs. hand-authored.
- **Difficulty robustness** — false-confidence rate as a curve over entropy bands (should stay low).
- **Domain reuse cost** — engineering effort to add domain N (target: a World-Model, no code).
- **Regression catch rate** — escaped defects that became permanent packs.
- **Overclaim-trap pass rate** — packs where QualGraph avoids `unsupportedClaimTraps`.
- **Held-out integrity** — dev/held-out score gap (a large gap signals overfitting).

Anti-metrics (explicitly *not* success): pack count, artifact volume, realism score in
isolation. More packs that all pass is failure, not progress.

---

## 13. Risks & mitigations

| Risk | Why it matters | Mitigation |
|---|---|---|
| **Self-marking** | passing proves shared assumptions, not capability | ground-truth-first compilation; persona separation; OSS transplants (§5.1) |
| **Overfitting / Goodhart** | product tuned to the lab, not to reality | held-out + blind corpus tiers, rotation; external validity (§5.2, §6.2) |
| **Realism theater** | messy-looking but not real distributions | source-capsule grounding; provenance discipline |
| **Discrimination blindness** | a suite everyone passes | `discriminationPower` gate; sabotaged variants |
| **External-validity gap** | lab success ≠ field success | pre-committed field loop (§6.2); lab framed as bridge |
| **Aspiration drift** | lab drifts toward Level-5 autonomy fantasy | honesty flags; real-vs-aspirational reporting; trust spine |
| **Maintenance cost** | corpus rots as product evolves | generative factory (cheap regen); stable artifact contract |
| **Licensing exposure** | demos/sharing on unsafe data | `redistributionSafe` provenance; capsule reuse policy as gate |

---

## 14. The graduation arc

The Scenario Lab's role is designed to **shift over time**, not to be permanent primary proof:

```
Pre-customer:   primary proof of capability + the design-partner surrogate
First partner:  co-primary — synthetic for breadth/edge cases, real evidence for validity
Scaling:        regression safety net + adversarial edge-case explorer; real evidence leads
```

As real evidence arrives, it progressively augments (never fully replaces) synthetic: real
data gives external validity and trust; the lab keeps giving breadth, adversarial entropy,
reproducibility, and regression safety that real data alone can't. The strategy succeeds
when the lab has made QualGraph good enough to *earn* that first customer — and then quietly
becomes the safety net that keeps it good.
