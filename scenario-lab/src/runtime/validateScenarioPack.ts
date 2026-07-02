import { access, readdir } from "node:fs/promises";
import { join } from "node:path";
import { readJson, readText, readYaml } from "./fs.ts";
import { isCoreArtifact, provenanceSidecarFor } from "./provenance.ts";

export type ValidationIssue = { code: string; message: string; file?: string };
export type ValidationSummary = { valid: boolean; errors: ValidationIssue[]; warnings: ValidationIssue[]; checkedFiles: string[] };

const requiredFiles = [
  "scenario.yaml",
  "org-profile.yaml",
  "journey-map.yaml",
  "git/pr.json",
  "git/changed-files.txt",
  "git/ownership-map.yaml",
  "ci/github-actions-run.json",
  "ci/smoke-junit.xml",
  "ci/regression-junit.xml",
  "ci/api-contract-junit.xml",
  "ci/accessibility-junit.xml",
  "tests/playwright-results.json",
  "tests/cypress-results.json",
  "tests/testrail-cases.csv",
  "telemetry/tracking-plan.json",
  "telemetry/ci-emitted-events.json",
  "telemetry/production-path-sample.json",
  "flags/feature-flags.json",
  "observability/datadog-errors.json",
  "observability/splunk-logs.ndjson",
  "incidents/prior-incidents.json",
  "release/manual-release-checklist.md",
  "release/waiver-history.json",
  "ground-truth/expected-impact-draft.json",
  "ground-truth/expected-test-recommendation.json",
  "ground-truth/expected-deterministic-validation.json",
  "ground-truth/expected-failure-clusters.json",
  "ground-truth/expected-release-evidence-pack.json",
  "expected-evaluation.yaml"
];

export async function validateScenarioPack(rootDir: string): Promise<ValidationSummary> {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const checkedFiles: string[] = [];

  const strict = await isStrictPack(rootDir);
  const dynamicRequiredFiles = [...requiredFiles, ...(strict ? ["entropy-profile.yaml", "ground-truth/causal-graph.json"] : [])];

  for (const relative of dynamicRequiredFiles) {
    const file = join(rootDir, relative);
    try {
      await access(file);
      checkedFiles.push(relative);
    } catch {
      errors.push({ code: "missing_required_artifact", message: `missing required artifact: ${relative}`, file: relative });
    }
  }

  if (errors.length === 0) {
    await validateObject(rootDir, "scenario.yaml", ["scenarioId", "domain", "journeyId", "mode", "description", "expectedQualGraphBehavior"], errors, "invalid_scenario_metadata");
    await validateObject(rootDir, "org-profile.yaml", ["orgName", "teams", "tools", "releaseProcess"], errors, "invalid_org_profile");
    await validateObject(rootDir, "journey-map.yaml", ["journeyId", "mappedAreas", "unknownAreas"], errors, "invalid_journey_map");
    await validateObject(rootDir, "telemetry/tracking-plan.json", ["rules"], errors, "invalid_tracking_plan");
    await validateObject(rootDir, "ground-truth/expected-impact-draft.json", ["highConfidenceImpact", "mediumConfidenceImpact", "lowConfidenceImpact", "unknownsNeedingConfirmation"], errors, "invalid_ground_truth");
    await validateObject(rootDir, "ground-truth/expected-test-recommendation.json", ["recommendedValidation", "doNotSkipWithoutApproval", "humanApprovalRequired"], errors, "invalid_ground_truth");
    await validateObject(rootDir, "ground-truth/expected-deterministic-validation.json", ["expectedFailures"], errors, "invalid_ground_truth");
    if (strict) {
      await validateObject(rootDir, "entropy-profile.yaml", ["entropyProfile"], errors, "invalid_entropy_profile");
      await validateObject(rootDir, "ground-truth/causal-graph.json", ["scenarioId", "primaryJourney", "trueRootCause", "causalChain", "directEvidenceRefs", "misleadingEvidenceRefs", "knownUnknowns", "unsupportedClaimTraps", "deterministicRules"], errors, "invalid_causal_graph");
    }

    const trackingPlan = await readJson<any>(join(rootDir, "telemetry/tracking-plan.json"));
    if (!Array.isArray(trackingPlan.rules) || trackingPlan.rules.length === 0) {
      errors.push({ code: "scenario_has_no_deterministic_rule", message: "scenario has no deterministic rule", file: "telemetry/tracking-plan.json" });
    }
    for (const rule of trackingPlan.rules ?? []) {
      if (!rule.mode || rule.blocking !== false) {
        warnings.push({ code: "deterministic_rule_not_advisory", message: `rule ${rule.ruleId} should be advisory and non-blocking for Phase 2`, file: "telemetry/tracking-plan.json" });
      }
    }

    for (const junit of ["ci/smoke-junit.xml", "ci/regression-junit.xml", "ci/api-contract-junit.xml", "ci/accessibility-junit.xml"]) {
      const text = await readText(join(rootDir, junit));
      if (!text.includes("<testsuite") && !text.includes("<testsuites")) {
        errors.push({ code: "malformed_junit_xml", message: `malformed JUnit XML: ${junit}`, file: junit });
      }
    }

    const ownership = await readYaml<any>(join(rootDir, "git/ownership-map.yaml"));
    if (!ownership.owners || Object.keys(ownership.owners).length === 0) {
      errors.push({ code: "missing_owner_mapping", message: "missing owner mapping", file: "git/ownership-map.yaml" });
    }

    const impact = await readJson<any>(join(rootDir, "ground-truth/expected-impact-draft.json"));
    if (!Array.isArray(impact.highConfidenceImpact) || !Array.isArray(impact.unknownsNeedingConfirmation)) {
      errors.push({ code: "expected_output_missing_confidence_labels", message: "expected output missing confidence labels", file: "ground-truth/expected-impact-draft.json" });
    }
    await validateProvenance(rootDir, strict, errors, warnings, checkedFiles);
    if (strict) await validateEntropyAlignment(rootDir, errors);
  }

  return { valid: errors.length === 0, errors, warnings, checkedFiles };
}

async function isStrictPack(rootDir: string): Promise<boolean> {
  try {
    const scenario = await readYaml<any>(join(rootDir, "scenario.yaml"));
    return scenario.strictProvenance === true || scenario.scenarioId?.includes("storm") || scenario.scenarioId?.includes("drift");
  } catch {
    return false;
  }
}

async function validateProvenance(rootDir: string, strict: boolean, errors: ValidationIssue[], warnings: ValidationIssue[], checkedFiles: string[]) {
  const artifacts = await listAllFiles(rootDir);
  for (const relative of artifacts.filter(isCoreArtifact)) {
    const sidecar = provenanceSidecarFor(relative);
    try {
      await access(join(rootDir, sidecar));
      checkedFiles.push(sidecar);
      const provenance = await readJson<any>(join(rootDir, sidecar));
      if (!Array.isArray(provenance.seedSources) || provenance.seedSources.length === 0 || !Array.isArray(provenance.syntheticEdits) || provenance.syntheticEdits.length === 0) {
        errors.push({ code: "invalid_provenance", message: `${sidecar} must include seedSources and syntheticEdits`, file: sidecar });
      }
      if (provenance.redistributionSafe === false) {
        errors.push({ code: "unsafe_source_redistribution", message: `${sidecar} is not redistribution safe`, file: sidecar });
      }
      const sanitizationStatus = String(provenance.sanitizationStatus ?? "");
      if (sanitizationStatus.includes("raw_source_included") && provenance.reviewedForRedistribution !== true) {
        errors.push({ code: "raw_source_claim_not_reviewed", message: `${sidecar} claims raw source content without review`, file: sidecar });
      }
    } catch {
      const issue = { code: "missing_provenance", message: `missing provenance sidecar: ${sidecar}`, file: sidecar };
      if (strict) errors.push(issue);
      else warnings.push(issue);
    }
  }
}

async function validateEntropyAlignment(rootDir: string, errors: ValidationIssue[]) {
  const entropy = await readYaml<any>(join(rootDir, "entropy-profile.yaml"));
  const profile = entropy.entropyProfile ?? {};
  const allText = await readPackText(rootDir);
  if (profile.telemetrySchemaDrift === "high" && !allText.includes("schema_drift")) {
    errors.push({ code: "entropy_alignment_failed", message: "telemetrySchemaDrift=high requires a schema_drift marker" });
  }
  if (profile.flakyTestRate > 0 && !allText.includes("flaky")) {
    errors.push({ code: "entropy_alignment_failed", message: "flakyTestRate > 0 requires flaky history markers" });
  }
  if (["medium", "high"].includes(profile.governanceContradiction) && !allText.includes("contradiction")) {
    errors.push({ code: "entropy_alignment_failed", message: "governanceContradiction requires contradiction evidence" });
  }
}

async function listAllFiles(rootDir: string): Promise<string[]> {
  const result: string[] = [];
  async function walk(relativeDir: string) {
    const entries = await readdir(join(rootDir, relativeDir), { withFileTypes: true });
    for (const entry of entries) {
      const relative = join(relativeDir, entry.name).replace(/^\.\//, "");
      if (entry.isDirectory()) await walk(relative);
      else result.push(relative);
    }
  }
  await walk(".");
  return result;
}

async function readPackText(rootDir: string): Promise<string> {
  const files = await listAllFiles(rootDir);
  const chunks = [];
  for (const file of files.filter((item) => !item.endsWith(".provenance.json"))) {
    chunks.push(await readText(join(rootDir, file)));
  }
  return chunks.join("\n");
}

async function validateObject(rootDir: string, relative: string, keys: string[], errors: ValidationIssue[], code: string) {
  try {
    const object = relative.endsWith(".yaml") ? await readYaml<any>(join(rootDir, relative)) : await readJson<any>(join(rootDir, relative));
    for (const key of keys) {
      if (!(key in object)) errors.push({ code, message: `${relative} missing ${key}`, file: relative });
    }
  } catch (error) {
    errors.push({ code, message: `${relative} failed validation: ${(error as Error).message}`, file: relative });
  }
}
