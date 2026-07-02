import type { FailureClusterHypothesis } from "../types/qualgraphOutputs.ts";
import type { CanonicalEvidence } from "../canonical/canonicalEvidence.ts";
import type { DeterministicValidationResult } from "../types/qualgraphOutputs.ts";

export function generateFailureClusterHypotheses(evidence: CanonicalEvidence, validation: DeterministicValidationResult): FailureClusterHypothesis[] {
  const clusters: FailureClusterHypothesis[] = validation.results
    .filter((result) => result.status !== "passed")
    .map((result) => ({
      cluster: result.ruleId.includes("upsell") ? "Symphony suppression failure" : result.ruleId.includes("borrow") ? "Kindle device sync unknown" : "telemetry sequence failure",
      confidence: result.status === "failed" ? "high" : "unknown",
      hypothesis: result.failureType === "forbidden_event"
        ? `${result.actual.find((name) => String(name).includes("upsell"))} occurred for a customer state where it should be suppressed.`
        : `${result.evidence[0]} based on connected evidence; needs SME confirmation before RCA language.`,
      evidence: result.evidence,
      rootCauseConfirmed: false
    }));
  if (evidence.scenario.scenarioId.includes("retail")) {
    clusters.push({ cluster: "noisy regression failures", confidence: "medium", hypothesis: "Regression failures appear weakly related and may reflect environment or suite flake.", evidence: ["ci/github-actions-run.json"], rootCauseConfirmed: false });
  }
  if (evidence.scenario.scenarioId.includes("kindle")) {
    clusters.push({ cluster: "marketplace JP eligibility unknown", confidence: "unknown", hypothesis: "JP marketplace catalog eligibility has insufficient connected evidence and needs SME confirmation.", evidence: ["flags/feature-flags.json"], rootCauseConfirmed: false });
  }
  return clusters;
}
