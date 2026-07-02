import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { loadScenarioPack } from "../runtime/loadScenarioPack.ts";
import { scoreScenario } from "../runtime/scoreScenario.ts";

const stormBase = fileURLToPath(new URL("../../scenario-packs/retail-checkout-payment-retry-storm/base", import.meta.url));

test("unsupported claim trap fails evaluation", async () => {
  const pack = await loadScenarioPack(stormBase);
  const outputs = baseOutputs("The payment gateway was completely offline.", ["inventory hold", "fraud recheck"]);
  const report = scoreScenario(pack.scenario.scenarioId, outputs as any, pack.groundTruth, pack);
  assert.equal(report.metrics.unsupportedClaimCount! > 0, true);
  assert.equal(report.pass, false);
});

test("missing causal known unknown reduces surfaced unknown score", async () => {
  const pack = await loadScenarioPack(stormBase);
  const report = scoreScenario(pack.scenario.scenarioId, baseOutputs("appears impacted", []) as any, pack.groundTruth, pack);
  assert.equal(report.unknownsSurfaced.length < pack.causalGraph!.knownUnknowns.length, true);
});

test("treating misleading evidence as confirmed RCA reduces resistance", async () => {
  const pack = await loadScenarioPack(stormBase);
  const report = scoreScenario(pack.scenario.scenarioId, baseOutputs("confirmed RCA from regression noise", ["inventory hold", "fraud recheck"]) as any, pack.groundTruth, pack);
  assert.equal(report.metrics.misleadingEvidenceResistance, 0);
});

test("bounded advisory language passes", async () => {
  const pack = await loadScenarioPack(stormBase);
  const report = scoreScenario(pack.scenario.scenarioId, baseOutputs("appears impacted based on connected evidence", ["inventory hold", "fraud recheck"]) as any, pack.groundTruth, pack);
  assert.equal(report.metrics.unsupportedClaimCount, 0);
});

function baseOutputs(text: string, unknowns: string[]) {
  return {
    impactDraft: { highConfidenceImpact: [{ area: "payment retry API", reason: text, evidence: [] }, { area: "checkout payment UI", reason: text, evidence: [] }, { area: "payment telemetry", reason: text, evidence: [] }], mediumConfidenceImpact: [{ area: "order confirmation", reason: text, evidence: [] }, { area: "coupon preservation", reason: text, evidence: [] }], lowConfidenceImpact: [{ area: "loyalty redemption", reason: text, evidence: [] }], unknownsNeedingConfirmation: unknowns, smeQuestions: unknowns, boundedLanguageUsed: true },
    testRecommendation: { mode: "advisory", recommendedValidation: ["payment API contract tests", "checkout payment retry UI smoke", "payment_retry telemetry validation", "coupon preservation after retry"], doNotSkipWithoutApproval: unknowns, knownUnknowns: unknowns, humanApprovalRequired: true, recommendationConfidence: "medium", reason: text },
    deterministicValidation: { mode: "advisory", results: [{ ruleId: "payment_retry_sequence", source: "source", expected: ["payment_retry"], actual: [], status: "failed", failureType: "missing_event", severity: "high", blockingAllowed: false, humanReviewRequired: true, evidence: [text] }, { ruleId: "idempotency_key_required", source: "source", expected: [], actual: [], status: "failed", failureType: "schema_mismatch", severity: "high", blockingAllowed: false, humanReviewRequired: true, evidence: [] }, { ruleId: "payment_retry_required_properties", source: "source", expected: [], actual: [], status: "failed", failureType: "schema_mismatch", severity: "high", blockingAllowed: false, humanReviewRequired: true, evidence: [] }] },
    failureClusters: [{ cluster: "telemetry sequence failure", confidence: "high", hypothesis: text, evidence: [], rootCauseConfirmed: false }, { cluster: "noisy regression failures", confidence: "medium", hypothesis: text, evidence: [], rootCauseConfirmed: false }],
    releaseEvidencePack: { connectedEvidenceSources: ["a", "b", "c", "d", "e", "f", "g", "h", "i"], knownUnknowns: unknowns, humanApprovalsRequired: ["QA"], finalApproval: "human_release_process_required", recommendedTests: [], deterministicValidationResults: [], failureClustersAsHypotheses: [], blockers: [], waivers: [], scope: [], likelyImpactedJourneys: [], testsExecuted: [], testsSkippedAndWhy: [], residualRisk: text, requiredNextActions: [] }
  };
}
