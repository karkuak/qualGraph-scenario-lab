import type { EvaluationReport } from "../types/evaluation.ts";

export function generateEvaluationReport(report: EvaluationReport): string {
  return [
    `# Scenario Lab Evaluation: ${report.scenarioId}`,
    "",
    `Pass: ${report.pass ? "yes" : "no"}`,
    `Overall score: ${report.overallScore}`,
    "",
    "## Metrics",
    `- impactPrecision: ${report.metrics.impactPrecision}`,
    `- impactRecall: ${report.metrics.impactRecall}`,
    `- deterministicCorrectness: ${report.metrics.deterministicCorrectness}`,
    `- unsupportedClaimCount: ${report.metrics.unsupportedClaimCount}`,
    `- boundedLanguageCompliance: ${report.metrics.boundedLanguageCompliance}`,
    `- releaseEvidenceCompleteness: ${report.metrics.releaseEvidenceCompleteness}`,
    ...(report.realismScore ? [
      "",
      "## Realism Score",
      `- overall: ${report.realismScore.overall}`,
      `- artifactBreadth: ${report.realismScore.artifactBreadth}`,
      `- provenanceCompleteness: ${report.realismScore.provenanceCompleteness}`,
      `- hiddenTruthQuality: ${report.realismScore.hiddenTruthQuality}`,
      `- entropyCoverage: ${report.realismScore.entropyCoverage}`
    ] : []),
    ...(report.entropyProfile ? [
      "",
      "## Entropy Profile",
      `- ${JSON.stringify(report.entropyProfile)}`
    ] : []),
    "",
    "## Detected Correctly",
    ...list(report.detectedCorrectly),
    "",
    "## Missed",
    ...list(report.missed),
    "",
    "## Over-Classified",
    ...list(report.overClassified),
    "",
    "## Unknowns Surfaced",
    ...list(report.unknownsSurfaced),
    ""
  ].join("\n");
}

function list(items: string[]): string[] {
  return items.length === 0 ? ["- none"] : items.map((item) => `- ${item}`);
}
