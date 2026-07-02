import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { calculateRealismScore } from "../evaluation/realismScore.ts";
import { loadScenarioPack } from "../runtime/loadScenarioPack.ts";
import { validateScenarioPack } from "../runtime/validateScenarioPack.ts";

const stormBase = fileURLToPath(new URL("../../scenario-packs/retail-checkout-payment-retry-storm/base", import.meta.url));
const kuDrift = fileURLToPath(new URL("../../scenario-packs/kindle-unlimited-bookshelf-entitlement-experiment-drift", import.meta.url));

test("retail storm pack realism score clears threshold", async () => {
  const score = calculateRealismScore(await loadScenarioPack(stormBase));
  assert.ok(score.overall >= 0.75);
  assert.ok(score.provenanceCompleteness >= 0.85);
  assert.ok(score.hiddenTruthQuality >= 0.85);
});

test("KU entitlement experiment drift realism score clears threshold", async () => {
  const score = calculateRealismScore(await loadScenarioPack(kuDrift));
  assert.ok(score.overall >= 0.75);
  assert.ok(score.provenanceCompleteness >= 0.85);
  assert.ok(score.hiddenTruthQuality >= 0.85);
});

test("entropy profiles align with strict scenario artifacts", async () => {
  assert.equal((await validateScenarioPack(stormBase)).valid, true);
  assert.equal((await validateScenarioPack(kuDrift)).valid, true);
});

test("causal graphs include direct evidence, misleading evidence, traps, and unknowns", async () => {
  for (const packDir of [stormBase, kuDrift]) {
    const graph = (await loadScenarioPack(packDir)).causalGraph!;
    assert.ok(graph.directEvidenceRefs.length > 0);
    assert.ok(graph.misleadingEvidenceRefs.length > 0);
    assert.ok(graph.unsupportedClaimTraps.length > 0);
    assert.ok(graph.knownUnknowns.length > 0);
  }
});
