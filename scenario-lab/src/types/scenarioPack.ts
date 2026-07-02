export type Confidence = "high" | "medium" | "low" | "unknown";

export type ScenarioMetadata = {
  scenarioId: string;
  domain: string;
  journeyId: string;
  maturityStage: string;
  mode: "advisory";
  businessCriticality: "low" | "medium" | "high";
  primaryRule?: string;
  primaryRules?: string[];
  description: string;
  expectedQualGraphBehavior: string;
};

export type JourneyArea = {
  area: string;
  confidence: Confidence;
  reason?: string;
};

export type JourneyMap = {
  journeyId: string;
  mappedAreas: JourneyArea[];
  unknownAreas: string[];
};

export type OrgProfile = {
  orgName: string;
  teams: string[];
  tools: string[];
  releaseProcess: string[];
};

export type ScenarioPack = {
  rootDir: string;
  scenario: ScenarioMetadata;
  orgProfile: OrgProfile;
  journeyMap: JourneyMap;
  entropyProfile?: EntropyProfile;
  causalGraph?: CausalGraph;
  provenance: Record<string, ArtifactProvenance>;
  artifacts: Record<string, unknown>;
  groundTruth: GroundTruth;
};

export type EntropyProfile = {
  entropyProfile: {
    timestampSkew: "low" | "medium" | "high";
    staleTestRate: number;
    missingOwnerRate: number;
    orphanPrRate: number;
    flakyTestRate: number;
    telemetrySchemaDrift: "low" | "medium" | "high";
    ciLogTruncation: "low" | "medium" | "high";
    featureFlagMismatch: "low" | "medium" | "high";
    governanceContradiction: "low" | "medium" | "high";
    incidentFalseLeads: "low" | "medium" | "high";
    missingCorrelationIdRate: number;
    duplicateEventRate: number;
  };
};

export type ArtifactProvenance = {
  artifactId: string;
  artifactType: string;
  seedSources: Array<{ sourceId: string; usage: string }>;
  syntheticEdits: string[];
  sanitizationStatus: string;
  redistributionSafe: boolean;
  confidence: Confidence;
  knownLimitations: string[];
};

export type CausalGraph = {
  scenarioId: string;
  primaryJourney: string;
  trueRootCause: string;
  causalChain: Array<{ step: number; artifactRef: string; event: string; truthRole: string }>;
  directEvidenceRefs: string[];
  misleadingEvidenceRefs: string[];
  knownUnknowns: string[];
  unsupportedClaimTraps: string[];
  deterministicRules: string[];
};

export type GroundTruth = {
  impactDraft: ExpectedImpactDraft;
  testRecommendation: ExpectedTestRecommendation;
  deterministicValidation: ExpectedDeterministicValidation;
  failureClusters: ExpectedFailureClusters;
  releaseEvidencePack: ExpectedReleaseEvidencePack;
  expectedEvaluation: { passThreshold: number };
};

export type ExpectedImpactDraft = {
  highConfidenceImpact: string[];
  mediumConfidenceImpact: string[];
  lowConfidenceImpact: string[];
  unknownsNeedingConfirmation: string[];
};

export type ExpectedTestRecommendation = {
  recommendedValidation: string[];
  doNotSkipWithoutApproval: string[];
  humanApprovalRequired: true;
};

export type ExpectedDeterministicValidation = {
  expectedFailures: Array<{
    ruleId: string;
    status: "failed" | "passed" | "inconclusive";
    failureType: string;
    missingEvent?: string;
    observedForbiddenEvent?: string;
    blockingAllowed: false;
    humanReviewRequired: true;
  }>;
};

export type ExpectedFailureClusters = {
  clusters: Array<{ cluster: string; confidence: Confidence; hypothesis: string }>;
};

export type ExpectedReleaseEvidencePack = {
  requiredStatements: string[];
  knownUnknowns: string[];
  finalApproval: "human_release_process_required";
};
