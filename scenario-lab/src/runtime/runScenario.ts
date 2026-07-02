import { cp, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildCanonicalEvidence } from "../canonical/canonicalEvidence.ts";
import { buildJourneyQualityMap } from "../simulatedQualGraph/buildJourneyQualityMap.ts";
import { generateAdvisoryTestRecommendation } from "../simulatedQualGraph/generateAdvisoryTestRecommendation.ts";
import { generateFailureClusterHypotheses } from "../simulatedQualGraph/generateFailureClusterHypotheses.ts";
import { generateImpactDraft } from "../simulatedQualGraph/generateImpactDraft.ts";
import { generateReleaseEvidencePack } from "../simulatedQualGraph/generateReleaseEvidencePack.ts";
import { runDeterministicValidation } from "../simulatedQualGraph/runDeterministicValidation.ts";
import { runTelemetryTestValidation } from "../adapters/telemetrytestAdapter.ts";
import { scoreScenario } from "./scoreScenario.ts";
import { generateEvaluationReport } from "./generateEvaluationReport.ts";
import { loadScenarioPack } from "./loadScenarioPack.ts";
import { validateScenarioPack } from "./validateScenarioPack.ts";
import { writeJson } from "./fs.ts";
import { applyEntropyProfile } from "./applyEntropyProfile.ts";

export type EngineChoice = "simulated" | "telemetrytest";

export async function runScenario(packDir: string, outDir: string, options: { variant?: string; engine?: EngineChoice } = {}) {
  const resolvedPackDir = await resolvePackDir(packDir, options.variant);
  const validation = await validateScenarioPack(resolvedPackDir);
  if (!validation.valid) {
    const message = validation.errors.map((error) => `${error.code}: ${error.message}`).join("\n");
    throw new Error(`Scenario pack authoring errors:\n${message}`);
  }
  const loadedPack = await loadScenarioPack(resolvedPackDir);
  const pack = applyEntropyProfile(loadedPack, loadedPack.entropyProfile);
  const canonicalEvidence = buildCanonicalEvidence(pack);
  const qualityMap = buildJourneyQualityMap(canonicalEvidence);
  const impactDraft = generateImpactDraft(qualityMap);
  const testRecommendation = generateAdvisoryTestRecommendation(qualityMap, impactDraft);
  // Engine switch: "telemetrytest" runs the REAL shipped product (Qualiber packaged action)
  // for the deterministic-validation step; everything else stays simulated (Phase 2 scope).
  const deterministicValidation = options.engine === "telemetrytest"
    ? await runTelemetryTestValidation(
        { scenarioId: pack.scenario.scenarioId, journeyId: pack.scenario.journeyId, telemetry: canonicalEvidence.telemetry },
        { workDir: join(outDir, "telemetrytest-engine") },
      )
    : runDeterministicValidation(canonicalEvidence.telemetry);
  const failureClusters = generateFailureClusterHypotheses(canonicalEvidence, deterministicValidation);
  const releaseEvidencePack = generateReleaseEvidencePack(canonicalEvidence, impactDraft, testRecommendation, deterministicValidation, failureClusters);
  const evaluationReport = scoreScenario(pack.scenario.scenarioId, { impactDraft, testRecommendation, deterministicValidation, failureClusters, releaseEvidencePack }, pack.groundTruth, pack);
  const markdown = generateEvaluationReport(evaluationReport);

  await mkdir(outDir, { recursive: true });
  await writeJson(join(outDir, "actual-impact-draft.json"), impactDraft);
  await writeJson(join(outDir, "actual-test-recommendation.json"), testRecommendation);
  await writeJson(join(outDir, "actual-deterministic-validation.json"), deterministicValidation);
  await writeJson(join(outDir, "actual-failure-clusters.json"), failureClusters);
  await writeJson(join(outDir, "actual-release-evidence-pack.json"), releaseEvidencePack);
  await writeJson(join(outDir, "evaluation-report.json"), evaluationReport);
  await writeFile(join(outDir, "evaluation-report.md"), markdown);

  return { pack, canonicalEvidence, qualityMap, outputs: { impactDraft, testRecommendation, deterministicValidation, failureClusters, releaseEvidencePack }, evaluationReport, markdown };
}

export async function runAllScenarios(packsDir: string, outDir: string, options: { includeVariants?: boolean; engine?: EngineChoice } = {}) {
  const { readdir } = await import("node:fs/promises");
  const entries = await readdir(packsDir, { withFileTypes: true });
  const summaries = [];
  for (const entry of entries.filter((item) => item.isDirectory())) {
    const packRoot = join(packsDir, entry.name);
    const result = await runScenario(packRoot, join(outDir, entry.name), { engine: options.engine });
    summaries.push({
      scenarioId: result.pack.scenario.scenarioId,
      pass: result.evaluationReport.pass,
      overallScore: result.evaluationReport.overallScore,
      impactPrecision: result.evaluationReport.metrics.impactPrecision,
      impactRecall: result.evaluationReport.metrics.impactRecall,
      knownUnknownsSurfaced: result.evaluationReport.unknownsSurfaced.length,
      deterministicValidationCorrectness: result.evaluationReport.metrics.deterministicCorrectness,
      unsupportedClaimCount: result.evaluationReport.metrics.unsupportedClaimCount,
      boundedLanguageCompliance: result.evaluationReport.metrics.boundedLanguageCompliance,
      releaseEvidenceCompleteness: result.evaluationReport.metrics.releaseEvidenceCompleteness,
      realismScore: result.evaluationReport.realismScore?.overall,
      provenanceCompleteness: result.evaluationReport.realismScore?.provenanceCompleteness
    });
    if (options.includeVariants) {
      const variants = await listVariants(packRoot);
      for (const variant of variants) {
        const variantResult = await runScenario(packRoot, join(outDir, `${entry.name}-${variant}`), { variant, engine: options.engine });
        summaries.push({
          scenarioId: `${variantResult.pack.scenario.scenarioId}:${variant}`,
          pass: variantResult.evaluationReport.pass,
          overallScore: variantResult.evaluationReport.overallScore,
          impactPrecision: variantResult.evaluationReport.metrics.impactPrecision,
          impactRecall: variantResult.evaluationReport.metrics.impactRecall,
          knownUnknownsSurfaced: variantResult.evaluationReport.unknownsSurfaced.length,
          deterministicValidationCorrectness: variantResult.evaluationReport.metrics.deterministicCorrectness,
          unsupportedClaimCount: variantResult.evaluationReport.metrics.unsupportedClaimCount,
          boundedLanguageCompliance: variantResult.evaluationReport.metrics.boundedLanguageCompliance,
          releaseEvidenceCompleteness: variantResult.evaluationReport.metrics.releaseEvidenceCompleteness,
          realismScore: variantResult.evaluationReport.realismScore?.overall,
          provenanceCompleteness: variantResult.evaluationReport.realismScore?.provenanceCompleteness
        });
      }
    }
  }
  await writeJson(join(outDir, "combined-summary.json"), summaries);
  return summaries;
}

async function resolvePackDir(packDir: string, variant?: string): Promise<string> {
  const { access } = await import("node:fs/promises");
  const baseDir = join(packDir, "base");
  try {
    await access(baseDir);
  } catch {
    return packDir;
  }
  if (!variant) return baseDir;
  const overlay = join(packDir, "variants", variant);
  await access(overlay);
  const temp = await mkdtemp(join(tmpdir(), `scenario-variant-${variant}-`));
  await cp(baseDir, temp, { recursive: true });
  await cp(overlay, temp, { recursive: true, force: true });
  return temp;
}

async function listVariants(packRoot: string): Promise<string[]> {
  const { readdir } = await import("node:fs/promises");
  try {
    const entries = await readdir(join(packRoot, "variants"), { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch {
    return [];
  }
}
