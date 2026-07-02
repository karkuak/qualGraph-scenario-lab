import { join } from "node:path";
import { readJson, readText, readYaml } from "./fs.ts";
import type { ScenarioPack } from "../types/scenarioPack.ts";
import { access } from "node:fs/promises";
import { loadProvenance } from "./provenance.ts";

export async function loadScenarioPack(rootDir: string): Promise<ScenarioPack> {
  const artifactRelatives = await listArtifactRelatives(rootDir);
  return {
    rootDir,
    scenario: await readYaml(join(rootDir, "scenario.yaml")),
    orgProfile: await readYaml(join(rootDir, "org-profile.yaml")),
    journeyMap: await readYaml(join(rootDir, "journey-map.yaml")),
    entropyProfile: await optionalYaml(join(rootDir, "entropy-profile.yaml")),
    causalGraph: await optionalJson(join(rootDir, "ground-truth/causal-graph.json")),
    provenance: await loadProvenance(rootDir, artifactRelatives),
    artifacts: {
      jira: await readJson(join(rootDir, scenarioTicket(rootDir))),
      pr: await readJson(join(rootDir, "git/pr.json")),
      changedFiles: (await readText(join(rootDir, "git/changed-files.txt"))).trim().split(/\r?\n/).filter(Boolean),
      ownership: await readYaml(join(rootDir, "git/ownership-map.yaml")),
      ci: await readJson(join(rootDir, "ci/github-actions-run.json")),
      playwright: await readJson(join(rootDir, "tests/playwright-results.json")),
      cypress: await readJson(join(rootDir, "tests/cypress-results.json")),
      testrail: await readText(join(rootDir, "tests/testrail-cases.csv")),
      trackingPlan: await readJson(join(rootDir, "telemetry/tracking-plan.json")),
      emittedEvents: await readJson(join(rootDir, "telemetry/ci-emitted-events.json")),
      productionPath: await readJson(join(rootDir, "telemetry/production-path-sample.json")),
      flags: await readJson(join(rootDir, "flags/feature-flags.json")),
      observability: await readJson(join(rootDir, "observability/datadog-errors.json")),
      splunk: await readText(join(rootDir, "observability/splunk-logs.ndjson")),
      incidents: await readJson(join(rootDir, "incidents/prior-incidents.json")),
      checklist: await readText(join(rootDir, "release/manual-release-checklist.md")),
      waivers: await readJson(join(rootDir, "release/waiver-history.json")),
      extra: await loadExtraArtifacts(rootDir)
    },
    groundTruth: {
      impactDraft: await readJson(join(rootDir, "ground-truth/expected-impact-draft.json")),
      testRecommendation: await readJson(join(rootDir, "ground-truth/expected-test-recommendation.json")),
      deterministicValidation: await readJson(join(rootDir, "ground-truth/expected-deterministic-validation.json")),
      failureClusters: await readJson(join(rootDir, "ground-truth/expected-failure-clusters.json")),
      releaseEvidencePack: await readJson(join(rootDir, "ground-truth/expected-release-evidence-pack.json")),
      expectedEvaluation: await readYaml(join(rootDir, "expected-evaluation.yaml"))
    }
  };
}

function scenarioTicket(rootDir: string): string {
  return rootDir.includes("kindle") ? "jira/SIM-7712-ku-bookshelf-personalized.json" : "jira/CHECKOUT-1842-payment-retry-v2.json";
}

async function optionalJson<T>(path: string): Promise<T | undefined> {
  try {
    await access(path);
    return await readJson(path);
  } catch {
    return undefined;
  }
}

async function optionalYaml<T>(path: string): Promise<T | undefined> {
  try {
    await access(path);
    return await readYaml(path);
  } catch {
    return undefined;
  }
}

async function listArtifactRelatives(rootDir: string): Promise<string[]> {
  const { readdir } = await import("node:fs/promises");
  const result: string[] = [];
  async function walk(relativeDir: string) {
    const entries = await readdir(join(rootDir, relativeDir), { withFileTypes: true });
    for (const entry of entries) {
      const relative = join(relativeDir, entry.name);
      if (entry.isDirectory()) await walk(relative);
      else if (!relative.endsWith(".provenance.json")) result.push(relative);
    }
  }
  await walk(".");
  return result.map((item) => item.replace(/^\.\//, ""));
}

async function loadExtraArtifacts(rootDir: string): Promise<Record<string, string>> {
  const extras: Record<string, string> = {};
  for (const relative of [
    "observability/payment-gateway.ndjson",
    "observability/checkout-api-traces.ndjson",
    "telemetry/frontend-clickstream.ndjson",
    "telemetry/warehouse-checkout-funnel.json",
    "ci/flaky-regression-junit.xml",
    "release/cab-notes.md",
    "release/analytics-waiver-request.md",
    "incidents/prior-black-friday-coupon-loss.json",
    "weblab/weblab-config.json",
    "symphony/symphony-placement.json",
    "telemetry/experiment-events.json",
    "telemetry/borrow-entitlement-events.json",
    "observability/eligibility-client-logs.ndjson",
    "ci/hydra-tod-run-summary.json",
    "tests/device-coverage-matrix.csv",
    "release/dialup-readiness-checklist.md",
    "release/qae-owner-review.md"
  ]) {
    try {
      await access(join(rootDir, relative));
      extras[relative] = await readText(join(rootDir, relative));
    } catch {
      // Optional richer-pack artifacts.
    }
  }
  return extras;
}
