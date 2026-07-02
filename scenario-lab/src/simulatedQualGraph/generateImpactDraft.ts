import type { ImpactDraft } from "../types/qualgraphOutputs.ts";
import type { CanonicalQualityMap } from "./buildJourneyQualityMap.ts";

export function generateImpactDraft(map: CanonicalQualityMap): ImpactDraft {
  const impacts = (confidence: string) => map.evidence.journeyMap.mappedAreas
    .filter((area) => area.confidence === confidence)
    .map((area) => ({
      area: area.area,
      reason: `${area.area} appears impacted based on connected evidence and ${confidence} confidence mapping.`,
      evidence: ["journey-map.yaml", "git/pr.json", "tests/testrail-cases.csv"]
    }));
  return {
    scenarioId: map.scenarioId,
    journeyId: map.journeyId,
    change: map.evidence.change.title,
    highConfidenceImpact: impacts("high"),
    mediumConfidenceImpact: impacts("medium"),
    lowConfidenceImpact: impacts("low"),
    unknownsNeedingConfirmation: map.unknownAreas,
    smeQuestions: map.unknownAreas.map((area) => `Can the SME confirm whether ${area} is in scope for this release?`),
    boundedLanguageUsed: true
  };
}
