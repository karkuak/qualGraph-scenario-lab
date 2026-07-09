# ⚠️ Moved — this repository is archived

**The QualGraph Scenario Lab now lives inside the Qualiber monorepo:**
**https://github.com/karkuak/qualiber → `scenario-lab/`**

Converged on **2026-07-09** by Foundation Cut 3.0 (Phase 3), executing the
Accepted A0 repository-topology decision
(`docs/phases/phase-a/decisions/a0-repository-topology.md`): Product, UI, and
Scenario Lab share one workspace before the shared reference oracle lands.
The full history of this repository was imported via `git subtree` (Qualiber
PR #97), so `git log --follow` works across the move.

## Where things went

| Here | In the monorepo |
|---|---|
| `scenario-lab/` (src, scenario-packs, reasoning-evals, migration, source-capsules) | `scenario-lab/` (paths unchanged from the repo root) |
| `docs/` | `scenario-lab/docs/` |
| root `npm run …` commands | root `scenario-lab:*` scripts (see the command mapping in `scenario-lab/docs/phases/phase-a/decisions/a0-repository-topology-execution-addendum.md`) |

## Process

Lab changes ship through the Qualiber process: branch off `preprod` → PR →
the single `typecheck · test · build` gate (product half on Node 20, Lab half
on Node 22) → merge. A0 archive/adjudication preparation happens in the
monorepo — this repository is read-only and must not receive new work
(single-writable-home rule).
