import type { CanonicalEvidence } from "../canonical/canonicalEvidence.ts";

export type CanonicalQualityMap = {
  scenarioId: string;
  journeyId: string;
  nodes: string[];
  edges: Array<[string, string]>;
  evidenceLinks: string[];
  knownMappedAreas: string[];
  weaklyMappedAreas: string[];
  unknownAreas: string[];
  confidenceByArea: Record<string, string>;
  evidence: CanonicalEvidence;
};

export function buildJourneyQualityMap(evidence: CanonicalEvidence): CanonicalQualityMap {
  const confidenceByArea = Object.fromEntries(evidence.journeyMap.mappedAreas.map((area) => [area.area, area.confidence]));
  return {
    scenarioId: evidence.scenario.scenarioId,
    journeyId: evidence.scenario.journeyId,
    nodes: evidence.journeyMap.mappedAreas.map((area) => area.area),
    edges: evidence.journeyMap.mappedAreas.slice(1).map((area, index) => [evidence.journeyMap.mappedAreas[index].area, area.area]),
    evidenceLinks: ["ticket", "pr", "ci", "tests", "telemetry", "flags", "observability", "incidents", "release"],
    knownMappedAreas: evidence.journeyMap.mappedAreas.filter((area) => area.confidence === "high").map((area) => area.area),
    weaklyMappedAreas: evidence.journeyMap.mappedAreas.filter((area) => area.confidence === "medium" || area.confidence === "low").map((area) => area.area),
    unknownAreas: evidence.journeyMap.unknownAreas,
    confidenceByArea,
    evidence
  };
}
