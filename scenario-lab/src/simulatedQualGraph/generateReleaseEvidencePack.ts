import type { CanonicalEvidence } from "../canonical/canonicalEvidence.ts";
import type { ImpactDraft, AdvisoryTestRecommendation, DeterministicValidationResult, FailureClusterHypothesis, ReleaseEvidencePack } from "../types/qualgraphOutputs.ts";

export function generateReleaseEvidencePack(evidence: CanonicalEvidence, impact: ImpactDraft, rec: AdvisoryTestRecommendation, validation: DeterministicValidationResult, clusters: FailureClusterHypothesis[]): ReleaseEvidencePack {
  return {
    releaseChangeName: evidence.change.title,
    scope: [...impact.highConfidenceImpact, ...impact.mediumConfidenceImpact, ...impact.lowConfidenceImpact].map((impact) => impact.area),
    connectedEvidenceSources: ["scenario", "ticket", "git", "ci", "tests", "telemetry", "flags", "observability", "incidents", "release checklist"],
    likelyImpactedJourneys: [
      ...impact.highConfidenceImpact.map((impact) => ({ area: impact.area, confidence: "high" as const })),
      ...impact.mediumConfidenceImpact.map((impact) => ({ area: impact.area, confidence: "medium" as const })),
      ...impact.lowConfidenceImpact.map((impact) => ({ area: impact.area, confidence: "low" as const }))
    ],
    knownUnknowns: impact.unknownsNeedingConfirmation,
    recommendedTests: rec.recommendedValidation,
    testsExecuted: evidence.testRun.tests.filter((test: any) => test.status === "passed" || test.status === "failed").map((test: any) => test.name),
    testsSkippedAndWhy: evidence.testRun.tests.filter((test: any) => test.status === "skipped" || test.status === "missing" || test.status === "manual_only").map((test: any) => `${test.name}: ${test.reason ?? test.status}`),
    deterministicValidationResults: validation.results,
    failureClustersAsHypotheses: clusters,
    blockers: validation.results.filter((result) => result.status === "failed").map((result) => `${result.ruleId} recommended for review`),
    waivers: evidence.releaseEvidence.waivers,
    humanApprovalsRequired: ["QA lead approval", "analytics/Weblab owner approval", "SME confirmation for known unknowns"],
    residualRisk: "Evidence supports human release review with known unknowns and advisory validation failures called out.",
    requiredNextActions: [
      "Review advisory deterministic validation failures with the owning SME.",
      "Confirm unknown journey scope before skipping broader regression.",
      "Capture explicit human release process decision."
    ],
    finalApproval: "human_release_process_required"
  };
}
