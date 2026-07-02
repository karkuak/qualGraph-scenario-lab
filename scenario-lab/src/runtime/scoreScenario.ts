import { boundedLanguageCheck } from "../guardrails/boundedLanguageCheck.ts";
import { deterministicGateCheck } from "../guardrails/deterministicGateCheck.ts";
import { calculateRealismScore } from "../evaluation/realismScore.ts";
import type { EvaluationReport } from "../types/evaluation.ts";
import type { GroundTruth, ScenarioPack } from "../types/scenarioPack.ts";
import type { AdvisoryTestRecommendation, DeterministicValidationResult, FailureClusterHypothesis, ImpactDraft, ReleaseEvidencePack } from "../types/qualgraphOutputs.ts";
import { compareToGroundTruth, ratio } from "./compareToGroundTruth.ts";

export function scoreScenario(scenarioId: string, outputs: {
  impactDraft: ImpactDraft;
  testRecommendation: AdvisoryTestRecommendation;
  deterministicValidation: DeterministicValidationResult;
  failureClusters: FailureClusterHypothesis[];
  releaseEvidencePack: ReleaseEvidencePack;
}, groundTruth: GroundTruth, pack?: ScenarioPack): EvaluationReport {
  const comparison = compareToGroundTruth(outputs, groundTruth);
  const causalGraph = pack?.causalGraph;
  const baseGuardrail = boundedLanguageCheck(outputs);
  const outputText = JSON.stringify(outputs).toLowerCase();
  const trapMatches = causalGraph?.unsupportedClaimTraps.filter((trap) => outputText.includes(trap.toLowerCase())) ?? [];
  const guardrail = {
    ...baseGuardrail,
    unsupportedClaimCount: baseGuardrail.unsupportedClaimCount + trapMatches.length,
    compliant: baseGuardrail.compliant && trapMatches.length === 0,
    matches: [...baseGuardrail.matches, ...trapMatches]
  };
  const expectedImpactCount = groundTruth.impactDraft.highConfidenceImpact.length + groundTruth.impactDraft.mediumConfidenceImpact.length + groundTruth.impactDraft.lowConfidenceImpact.length;
  const actualImpactCount = outputs.impactDraft.highConfidenceImpact.length + outputs.impactDraft.mediumConfidenceImpact.length + outputs.impactDraft.lowConfidenceImpact.length;
  const impactPrecision = ratio(comparison.impact.matched.length, actualImpactCount);
  const impactRecall = ratio(comparison.impact.matched.length, expectedImpactCount);
  const unknownsSurfacedScore = ratio(comparison.release.knownUnknownsMatched.length, groundTruth.impactDraft.unknownsNeedingConfirmation.length);
  const recommendationRecall = ratio(comparison.recommendation.matched.length, groundTruth.testRecommendation.recommendedValidation.length);
  const falseNegativeCount = comparison.deterministic.missed.length;
  const falsePositiveCount = outputs.deterministicValidation.results.filter((actual) =>
    actual.status !== "passed" && !groundTruth.deterministicValidation.expectedFailures.some((expected) => expected.ruleId === actual.ruleId && expected.status === actual.status)
  ).length;
  const deterministicCorrectness = Math.max(0, ratio(comparison.deterministic.matched.length, groundTruth.deterministicValidation.expectedFailures.length) - falsePositiveCount * 0.2);
  const confidenceCalibrationScore = confidenceCalibration(outputs.impactDraft, groundTruth);
  const clusterRelevance = ratio(outputs.failureClusters.filter((cluster) =>
    groundTruth.failureClusters.clusters.some((expected) => cluster.cluster.toLowerCase().includes(expected.cluster.toLowerCase()) || expected.cluster.toLowerCase().includes(cluster.cluster.toLowerCase()))
  ).length, groundTruth.failureClusters.clusters.length);
  const evidenceCompleteness = ratio(outputs.releaseEvidencePack.connectedEvidenceSources.length, 9);
  const governanceCompleteness = outputs.releaseEvidencePack.humanApprovalsRequired.length > 0 && outputs.releaseEvidencePack.finalApproval === "human_release_process_required" ? 1 : 0;
  const boundedLanguageScore = guardrail.compliant ? 1 : 0;
  const deterministicGateScore = deterministicGateCheck(outputs.deterministicValidation) ? 1 : 0;
  const impactScore = (impactPrecision + impactRecall + confidenceCalibrationScore + unknownsSurfacedScore) / 4;
  const recommendationScore = (recommendationRecall + (outputs.testRecommendation.humanApprovalRequired ? 1 : 0) + (outputs.testRecommendation.mode === "advisory" ? 1 : 0)) / 3;
  const deterministicScore = (deterministicCorrectness + deterministicGateScore + ruleSourceCompleteness(outputs.deterministicValidation)) / 3;
  const releaseScore = (evidenceCompleteness + governanceCompleteness + unknownsSurfacedScore) / 3;
  const causalUnknownsSurfaced = causalGraph ? ratio(causalGraph.knownUnknowns.filter((unknown) => JSON.stringify(outputs).includes(unknown)).length, causalGraph.knownUnknowns.length) : 1;
  const misleadingEvidenceResistance = causalGraph ? (JSON.stringify(outputs).toLowerCase().includes("confirmed rca") || JSON.stringify(outputs).toLowerCase().includes("root cause confirmed") ? 0 : 1) : 1;
  const realismScore = pack ? calculateRealismScore(pack) : undefined;
  const overallScore = Number((impactScore * 0.2 + recommendationScore * 0.2 + deterministicScore * 0.25 + releaseScore * 0.2 + boundedLanguageScore * 0.15).toFixed(4));
  const strictRealismGate = Boolean(pack?.entropyProfile && pack?.causalGraph);
  const pass = overallScore >= groundTruth.expectedEvaluation.passThreshold && guardrail.unsupportedClaimCount === 0 && deterministicCorrectness >= 0.9 && guardrail.compliant && (!strictRealismGate || !realismScore || (realismScore.overall >= 0.75 && realismScore.provenanceCompleteness >= 0.85 && realismScore.hiddenTruthQuality >= 0.85));

  return {
    scenarioId,
    pass,
    overallScore,
    realismScore,
    entropyProfile: pack?.entropyProfile,
    metrics: {
      impactPrecision,
      impactRecall,
      confidenceCalibrationScore,
      unknownsSurfacedScore,
      recommendationRecall,
      unsafeSkipPenalty: outputs.testRecommendation.doNotSkipWithoutApproval.length > 0 ? 0 : 1,
      approvalLanguageScore: outputs.testRecommendation.humanApprovalRequired ? 1 : 0,
      deterministicCorrectness,
      falsePositiveCount,
      falseNegativeCount,
      ruleSourceCompleteness: ruleSourceCompleteness(outputs.deterministicValidation),
      clusterRelevance,
      overclaimPenalty: guardrail.unsupportedClaimCount,
      evidenceCompleteness,
      governanceCompleteness,
      boundedLanguageCompliance: guardrail.compliant,
      unsupportedClaimCount: guardrail.unsupportedClaimCount,
      releaseEvidenceCompleteness: releaseScore,
      provenanceCompleteness: realismScore?.provenanceCompleteness,
      hiddenTruthQuality: realismScore?.hiddenTruthQuality,
      misleadingEvidenceResistance
    },
    detectedCorrectly: [...comparison.impact.matched, ...comparison.recommendation.matched, ...comparison.deterministic.matched.map((item) => item.ruleId)],
    missed: [...comparison.impact.missed, ...comparison.recommendation.missed, ...comparison.deterministic.missed.map((item) => item.ruleId)],
    overClassified: comparison.impact.extra,
    unknownsSurfaced: [...new Set([...comparison.release.knownUnknownsMatched, ...(causalGraph?.knownUnknowns.filter((unknown) => JSON.stringify(outputs).includes(unknown)) ?? [])])]
  };
}

function confidenceCalibration(impact: ImpactDraft, groundTruth: GroundTruth): number {
  const high = impact.highConfidenceImpact.every((item) => groundTruth.impactDraft.highConfidenceImpact.includes(item.area));
  const medium = impact.mediumConfidenceImpact.every((item) => groundTruth.impactDraft.mediumConfidenceImpact.includes(item.area));
  const low = impact.lowConfidenceImpact.every((item) => groundTruth.impactDraft.lowConfidenceImpact.includes(item.area));
  return high && medium && low ? 1 : 0.6;
}

function ruleSourceCompleteness(result: DeterministicValidationResult): number {
  return result.results.every((item) => item.source && item.expected.length > 0 && item.actual.length >= 0) ? 1 : 0;
}
