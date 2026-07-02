import type { Confidence } from "./scenarioPack.ts";

export type EvidenceImpact = { area: string; reason: string; evidence: string[] };

export type ImpactDraft = {
  scenarioId: string;
  journeyId: string;
  change: string;
  highConfidenceImpact: EvidenceImpact[];
  mediumConfidenceImpact: EvidenceImpact[];
  lowConfidenceImpact: EvidenceImpact[];
  unknownsNeedingConfirmation: string[];
  smeQuestions: string[];
  boundedLanguageUsed: boolean;
};

export type AdvisoryTestRecommendation = {
  mode: "advisory";
  recommendedValidation: string[];
  doNotSkipWithoutApproval: string[];
  knownUnknowns: string[];
  humanApprovalRequired: true;
  recommendationConfidence: "medium";
  reason: string;
};

export type DeterministicValidationResult = {
  mode: "advisory";
  results: Array<{
    ruleId: string;
    source: string;
    expected: string[];
    actual: string[];
    status: "failed" | "passed" | "inconclusive";
    failureType: "missing_event" | "wrong_order" | "schema_mismatch" | "pii_detected" | "forbidden_event" | "none" | "scope_unknown";
    severity: "high" | "medium" | "low";
    blockingAllowed: false;
    humanReviewRequired: true;
    evidence: string[];
  }>;
};

export type FailureClusterHypothesis = {
  cluster: string;
  confidence: Confidence;
  hypothesis: string;
  evidence: string[];
  rootCauseConfirmed: false;
};

export type ReleaseEvidencePack = {
  releaseChangeName: string;
  scope: string[];
  connectedEvidenceSources: string[];
  likelyImpactedJourneys: Array<{ area: string; confidence: Confidence }>;
  knownUnknowns: string[];
  recommendedTests: string[];
  testsExecuted: string[];
  testsSkippedAndWhy: string[];
  deterministicValidationResults: DeterministicValidationResult["results"];
  failureClustersAsHypotheses: FailureClusterHypothesis[];
  blockers: string[];
  waivers: unknown[];
  humanApprovalsRequired: string[];
  residualRisk: string;
  requiredNextActions: string[];
  finalApproval: "human_release_process_required";
};
