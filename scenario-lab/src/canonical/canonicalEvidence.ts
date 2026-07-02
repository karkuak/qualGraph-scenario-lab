import type { ScenarioPack } from "../types/scenarioPack.ts";

export type CanonicalEvidence = {
  scenario: ScenarioPack["scenario"];
  journeyMap: ScenarioPack["journeyMap"];
  requirement: any;
  change: any;
  testRun: any;
  telemetry: any;
  featureFlags: any;
  incidents: any[];
  releaseEvidence: any;
};

export function buildCanonicalEvidence(pack: ScenarioPack): CanonicalEvidence {
  const artifacts = pack.artifacts as any;
  return {
    scenario: pack.scenario,
    journeyMap: pack.journeyMap,
    requirement: {
      id: artifacts.jira.id,
      source: "ticket",
      title: artifacts.jira.title,
      description: artifacts.jira.description,
      businessJourney: pack.scenario.journeyId,
      declaredScope: artifacts.jira.acceptanceCriteria ?? [],
      missingDetails: artifacts.jira.intentionallyOmitted ?? [],
      linkedArtifacts: ["git/pr.json", "telemetry/tracking-plan.json"],
      confidence: "medium"
    },
    change: {
      prId: artifacts.pr.id,
      title: artifacts.pr.title,
      changedFiles: artifacts.changedFiles,
      packages: artifacts.pr.changedPackages ?? [],
      services: inferServices(artifacts.changedFiles),
      featureFlags: artifacts.flags.flags ?? artifacts.flags.weblab ? [artifacts.flags.flagId ?? artifacts.flags.weblab?.weblabId] : [],
      owners: artifacts.ownership.owners,
      inferredJourneys: [pack.scenario.journeyId],
      confidence: "high"
    },
    testRun: {
      runId: artifacts.ci.runId,
      ciSystem: artifacts.ci.ciSystem,
      jobs: artifacts.ci.jobs,
      suites: [artifacts.playwright, artifacts.cypress],
      tests: [...(artifacts.playwright.tests ?? []), ...(artifacts.cypress.tests ?? [])],
      passedCount: countTests(artifacts, "passed"),
      failedCount: countTests(artifacts, "failed"),
      skippedCount: countTests(artifacts, "skipped"),
      flakySignals: artifacts.ci.flakySignals ?? [],
      artifacts: ["ci/*.xml", "tests/*.json"],
      confidence: "high"
    },
    telemetry: {
      trackingPlanVersion: artifacts.trackingPlan.version,
      rules: artifacts.trackingPlan.rules,
      expectedSequences: artifacts.trackingPlan.rules.map((rule: any) => rule.expectedSequence ?? rule.expected),
      emittedEvents: artifacts.emittedEvents.events,
      productionPathSamples: artifacts.productionPath.paths,
      missingEvents: [],
      malformedEvents: [],
      wrongOrderEvents: [],
      piiFindings: []
    },
    featureFlags: artifacts.flags,
    incidents: artifacts.incidents.incidents ?? [],
    releaseEvidence: {
      checklistItems: artifacts.checklist.split(/\r?\n/).filter((line: string) => line.startsWith("- ")).map((line: string) => line.slice(2)),
      waivers: artifacts.waivers.currentWaivers ?? [],
      approvals: [],
      blockers: [],
      knownUnknowns: pack.journeyMap.unknownAreas,
      residualRisk: "Known unknowns require SME confirmation before human release review.",
      humanApprovalRequired: true
    }
  };
}

function inferServices(files: string[]): string[] {
  return [...new Set(files.map((file) => file.split("/").slice(0, 3).join("/")))];
}

function countTests(artifacts: any, status: string): number {
  return [...(artifacts.playwright.tests ?? []), ...(artifacts.cypress.tests ?? [])].filter((test: any) => test.status === status).length;
}
