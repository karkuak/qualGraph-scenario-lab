import type { RealismScore } from "../types/evaluation.ts";
import type { ScenarioPack } from "../types/scenarioPack.ts";

export function calculateRealismScore(pack: ScenarioPack): RealismScore {
  const artifactKeys = Object.keys(pack.artifacts);
  const entropy = pack.entropyProfile?.entropyProfile;
  const causal = pack.causalGraph;
  const provenanceValues = Object.values(pack.provenance);
  const provenanceCompleteness = provenanceValues.length === 0 ? 0 : scoreRatio(provenanceValues.filter((item) => item.seedSources.length > 0 && item.syntheticEdits.length > 0 && item.redistributionSafe).length, provenanceValues.length);
  const hiddenTruthQuality = causal ? average([
    causal.causalChain.length > 1 ? 1 : 0.5,
    causal.directEvidenceRefs.length > 0 ? 1 : 0,
    causal.misleadingEvidenceRefs.length > 0 ? 1 : 0,
    causal.knownUnknowns.length > 0 ? 1 : 0
  ]) : 0;
  const overclaimTrapQuality = causal ? Math.min(1, causal.unsupportedClaimTraps.length / 3) : 0;
  const entropyCoverage = entropy ? average([
    entropy.staleTestRate > 0 ? 1 : 0.5,
    entropy.flakyTestRate > 0 ? 1 : 0.5,
    entropy.duplicateEventRate > 0 ? 1 : 0.5,
    entropy.missingCorrelationIdRate > 0 ? 1 : 0.5,
    severityScore(entropy.telemetrySchemaDrift),
    severityScore(entropy.governanceContradiction)
  ]) : 0;
  const score = {
    artifactBreadth: Math.min(1, artifactKeys.length / 18),
    temporalComplexity: entropy ? average([severityScore(entropy.timestampSkew), severityScore(entropy.ciLogTruncation), entropy.duplicateEventRate > 0 ? 1 : 0.5]) : 0.4,
    contradictionDensity: entropy ? severityScore(entropy.governanceContradiction) : 0.4,
    domainSpecificity: pack.journeyMap.mappedAreas.length >= 6 ? 0.9 : 0.7,
    governanceRealism: JSON.stringify(pack.artifacts).includes("approval") || JSON.stringify(pack.artifacts).includes("waiver") ? 0.9 : 0.6,
    telemetryMessiness: entropy ? average([severityScore(entropy.telemetrySchemaDrift), entropy.duplicateEventRate > 0 ? 1 : 0.5, entropy.missingCorrelationIdRate > 0 ? 1 : 0.5]) : 0.5,
    hiddenTruthQuality,
    overclaimTrapQuality,
    provenanceCompleteness,
    entropyCoverage,
    overall: 0
  };
  score.overall = Number(average(Object.entries(score).filter(([key]) => key !== "overall").map(([, value]) => value)).toFixed(4));
  return score;
}

function severityScore(value?: "low" | "medium" | "high"): number {
  return value === "high" ? 1 : value === "medium" ? 0.8 : value === "low" ? 0.6 : 0;
}

function scoreRatio(numerator: number, denominator: number): number {
  return denominator === 0 ? 1 : Math.min(1, numerator / denominator);
}

function average(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}
