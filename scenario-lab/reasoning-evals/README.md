# Reasoning-skill eval cases (Phase 3, D1–D4: no case, no skill)

Authoritative case descriptors (`reasoning_skill_eval_v1`, Qualiber Backend LLD §24.1) for
the QE Reasoning Runtime skills. The Lab owns case identity, ground truth, corpus tiers,
entropy profiles, and sabotaged-solver definitions; the runtime owns only generic metric
computations.

## Pre-convergence execution seam (until Foundation Cut 3.0)

The product merge gate must enforce **skill-eval-before-merge**, and product CI does not
check out this repository in that gate. Until the workspace convergence (A0 decision)
lands:

- each case's **inputs and adjudicated ground truth are copied verbatim** into the product
  repo (`fixtures/phase3/eval/<case_id>/`) and **pinned by the `input_artifact_hashes`
  in the descriptor** — a drifted copy fails the product-side hash assertion;
- the **executor** is the product test `tests/phase3-skill-evals.test.ts` (accuracy +
  discrimination + overclaim gates per LLD §24.2), running in the product's
  `typecheck · test · build` merge gate;
- after Cut 3.0, the Lab evaluator becomes the executor and the product-side copy
  collapses into the shared workspace reference.

## Corpus tiers and integrity (D3)

Cases here are `development` tier — truth deliberately visible to implementers. Held-out
and blind tiers stay Lab-only and are NOT copied to the product repo. Ground truth in the
original packs is the A0 golden-archive adjudicated state; it was not authored by the
skill implementers.

## Known gaps (recorded, not hidden)

- `retail-checkout-payment-retry-storm` has no adjudicated impact ground truth, so the
  §24.2 "degrades gracefully across entropy" gate is not yet asserted for
  journey-impact-ppr. It activates when the Phase A compiler emits derived truth for
  entropy variants.
- `oracle_version` is a placeholder until the shared reference oracle exists (Cut 3.0 →
  Cut 3.2 gated work).
