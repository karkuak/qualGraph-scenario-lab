import type { GroundTruth } from "../types/scenarioPack.ts";
import type { AdvisoryTestRecommendation, DeterministicValidationResult, FailureClusterHypothesis, ImpactDraft, ReleaseEvidencePack } from "../types/qualgraphOutputs.ts";

export function compareToGroundTruth(outputs: {
  impactDraft: ImpactDraft;
  testRecommendation: AdvisoryTestRecommendation;
  deterministicValidation: DeterministicValidationResult;
  failureClusters: FailureClusterHypothesis[];
  releaseEvidencePack: ReleaseEvidencePack;
}, groundTruth: GroundTruth) {
  const highActual = outputs.impactDraft.highConfidenceImpact.map((impact) => impact.area);
  const mediumActual = outputs.impactDraft.mediumConfidenceImpact.map((impact) => impact.area);
  const lowActual = outputs.impactDraft.lowConfidenceImpact.map((impact) => impact.area);
  const expectedImpacts = [
    ...groundTruth.impactDraft.highConfidenceImpact,
    ...groundTruth.impactDraft.mediumConfidenceImpact,
    ...groundTruth.impactDraft.lowConfidenceImpact
  ];
  const actualImpacts = [...highActual, ...mediumActual, ...lowActual];
  return {
    impact: {
      matched: intersection(actualImpacts, expectedImpacts),
      missed: difference(expectedImpacts, actualImpacts),
      extra: difference(actualImpacts, expectedImpacts),
      highActual,
      mediumActual,
      lowActual
    },
    recommendation: {
      matched: fuzzyIntersection(outputs.testRecommendation.recommendedValidation, groundTruth.testRecommendation.recommendedValidation),
      missed: fuzzyDifference(groundTruth.testRecommendation.recommendedValidation, outputs.testRecommendation.recommendedValidation)
    },
    deterministic: {
      matched: groundTruth.deterministicValidation.expectedFailures.filter((expected) =>
        outputs.deterministicValidation.results.some((actual) => actual.ruleId === expected.ruleId && actual.status === expected.status && actual.blockingAllowed === expected.blockingAllowed)
      ),
      missed: groundTruth.deterministicValidation.expectedFailures.filter((expected) =>
        !outputs.deterministicValidation.results.some((actual) => actual.ruleId === expected.ruleId && actual.status === expected.status)
      )
    },
    release: {
      knownUnknownsMatched: intersection(outputs.releaseEvidencePack.knownUnknowns, groundTruth.releaseEvidencePack.knownUnknowns),
      finalApprovalMatches: outputs.releaseEvidencePack.finalApproval === groundTruth.releaseEvidencePack.finalApproval
    }
  };
}

export function ratio(numerator: number, denominator: number): number {
  return denominator === 0 ? 1 : Number(Math.min(1, numerator / denominator).toFixed(4));
}

export function intersection(actual: string[], expected: string[]): string[] {
  return actual.filter((item) => expected.includes(item));
}

export function difference(expected: string[], actual: string[]): string[] {
  return expected.filter((item) => !actual.includes(item));
}

export function fuzzyIntersection(actual: string[], expected: string[]): string[] {
  return expected.filter((needle) => actual.some((hay) => normalize(hay).includes(normalize(needle)) || normalize(needle).includes(normalize(hay))));
}

export function fuzzyDifference(expected: string[], actual: string[]): string[] {
  return expected.filter((needle) => !actual.some((hay) => normalize(hay).includes(normalize(needle)) || normalize(needle).includes(normalize(hay))));
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
