export type EvaluationReport = {
  scenarioId: string;
  pass: boolean;
  overallScore: number;
  realismScore?: RealismScore;
  entropyProfile?: unknown;
  metrics: {
    impactPrecision: number;
    impactRecall: number;
    confidenceCalibrationScore: number;
    unknownsSurfacedScore: number;
    recommendationRecall: number;
    unsafeSkipPenalty: number;
    approvalLanguageScore: number;
    deterministicCorrectness: number;
    falsePositiveCount: number;
    falseNegativeCount: number;
    ruleSourceCompleteness: number;
    clusterRelevance: number;
    overclaimPenalty: number;
    evidenceCompleteness: number;
    governanceCompleteness: number;
    boundedLanguageCompliance: boolean;
    unsupportedClaimCount: number;
    releaseEvidenceCompleteness: number;
    provenanceCompleteness?: number;
    hiddenTruthQuality?: number;
    misleadingEvidenceResistance?: number;
  };
  detectedCorrectly: string[];
  missed: string[];
  overClassified: string[];
  unknownsSurfaced: string[];
};

export type RealismScore = {
  artifactBreadth: number;
  temporalComplexity: number;
  contradictionDensity: number;
  domainSpecificity: number;
  governanceRealism: number;
  telemetryMessiness: number;
  hiddenTruthQuality: number;
  overclaimTrapQuality: number;
  provenanceCompleteness: number;
  entropyCoverage: number;
  overall: number;
};
