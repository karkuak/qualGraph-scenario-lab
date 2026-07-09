# A0 Repository Topology Decision

**Status:** Accepted  
**Date:** 2026-07-09 (revised same day after the Phase A design review — package
naming/content split)  
**Decision:** Converge Qualiber Product, UI, and Scenario Lab into one workspace/monorepo
before the shared Phase A reference oracle lands.

## Decision

Use the preferred topology from the Phase 3 operating model and Phase A design:

```text
Qualiber/
  packages/
    qe-contracts/         # generic oracle + eval contracts ONLY
    reference-oracle/
  src/                    # product backend
  ui/
  scenario-lab/           # includes the Lab-only authoring contracts
```

Package naming and contents follow the Phase 3 backend LLD (which is higher-precedence
and already names `packages/qe-contracts`); this supersedes the earlier
`packages/contracts` (Phase A HLD draft) and `packages/scenario-contracts` (Phase A LLD
draft) names.

**Content split (load-bearing):** `packages/qe-contracts` contains only the generic
oracle and evaluation contracts (`OracleProjection`, `OracleOutcome`, solver
input/output, case scores, and their schemas). The Scenario Lab **authoring contracts**
(`WorldModel`, `ScenarioIntent`, adjudication/migration/report schemas) live inside
`scenario-lab/` and are never importable by the product or by the oracle. This is what
makes the following sentence true rather than aspirational:

`packages/reference-oracle` imports only `packages/qe-contracts`. Product and
Scenario Lab both consume the same package version. The oracle is not copied between
repositories, and it does not import product, Scenario Lab, World-Model,
ScenarioIntent, filesystem, CLI, or UI code — and cannot transitively, because no
World-Model or ScenarioIntent code exists in any package it may import. An
import-graph architecture test enforces this split from the first PR.

## Consequences

- The current separate Scenario Lab repository remains the working location for A0
  archive/adjudication preparation only.
- Compiler/oracle implementation waits until the workspace move is complete and all four
  independent golden adjudications are recorded.
- The move must preserve current Scenario Lab history, commands, tests, and pack paths or
  provide an explicit coordinated migration.
- The frozen `ReasoningRecord` and `src/reasoning/` one-way dependency remain unchanged.
- Repository co-location does not weaken benchmark independence; derived truth,
  reviewer separation, hidden-truth boundaries, sabotage fixtures, and later held-out
  corpus governance provide that integrity.

## Implementation boundary

This record chooses the topology. It does not itself perform the repository move.
The convergence change requires a coordinated Qualiber PR based on `preprod`, with
Scenario Lab validation and Product `typecheck · test · build` green before merge.
