import assert from "node:assert/strict";
import { test } from "node:test";
import { boundedLanguageCheck } from "../guardrails/boundedLanguageCheck.ts";
import { scoreScenario } from "../runtime/scoreScenario.ts";

test("banned phrase in generated output fails bounded language check", () => {
  const result = boundedLanguageCheck({ text: "safe to release" });
  assert.equal(result.compliant, false);
  assert.equal(result.unsupportedClaimCount, 1);
});

test("missing expected unknown reduces score", () => {
  const report = scoreScenario("example", baseOutputs({ unknowns: [] }) as any, baseGroundTruth() as any);
  assert.ok(report.metrics.unknownsSurfacedScore < 1);
});

test("deterministic validation false negative reduces score", () => {
  const outputs = baseOutputs({ unknowns: ["inventory hold"] }) as any;
  outputs.deterministicValidation.results = [];
  const report = scoreScenario("example", outputs, baseGroundTruth() as any);
  assert.ok(report.metrics.deterministicCorrectness < 1);
});

function baseGroundTruth() {
  return {
    impactDraft: { highConfidenceImpact: ["payment retry API"], mediumConfidenceImpact: [], lowConfidenceImpact: [], unknownsNeedingConfirmation: ["inventory hold"] },
    testRecommendation: { recommendedValidation: ["payment API contract tests"], doNotSkipWithoutApproval: [], humanApprovalRequired: true },
    deterministicValidation: { expectedFailures: [{ ruleId: "payment_retry_sequence", status: "failed", failureType: "missing_event", blockingAllowed: false, humanReviewRequired: true }] },
    failureClusters: { clusters: [{ cluster: "telemetry sequence failure", confidence: "high", hypothesis: "missing event" }] },
    releaseEvidencePack: { requiredStatements: [], knownUnknowns: ["inventory hold"], finalApproval: "human_release_process_required" },
    expectedEvaluation: { passThreshold: 0.85 }
  };
}

function baseOutputs(options: { unknowns: string[] }) {
  return {
    impactDraft: { highConfidenceImpact: [{ area: "payment retry API", reason: "appears impacted", evidence: [] }], mediumConfidenceImpact: [], lowConfidenceImpact: [], unknownsNeedingConfirmation: options.unknowns, smeQuestions: [], boundedLanguageUsed: true },
    testRecommendation: { mode: "advisory", recommendedValidation: ["payment API contract tests"], doNotSkipWithoutApproval: options.unknowns, knownUnknowns: options.unknowns, humanApprovalRequired: true, recommendationConfidence: "medium", reason: "Based on connected evidence" },
    deterministicValidation: { mode: "advisory", results: [{ ruleId: "payment_retry_sequence", source: "source", expected: ["payment_retry"], actual: [], status: "failed", failureType: "missing_event", severity: "high", blockingAllowed: false, humanReviewRequired: true, evidence: [] }] },
    failureClusters: [{ cluster: "telemetry sequence failure", confidence: "high", hypothesis: "missing event", evidence: [], rootCauseConfirmed: false }],
    releaseEvidencePack: { connectedEvidenceSources: ["a", "b", "c", "d", "e", "f", "g", "h", "i"], knownUnknowns: options.unknowns, humanApprovalsRequired: ["QA"], finalApproval: "human_release_process_required" }
  };
}
