// Real-engine adapter: runs the shipped TelemetryTest AI product (Qualiber repo, packaged
// node20 action bundle) against a scenario pack's telemetry evidence, replacing the
// simulatedQualGraph deterministic validator with the real one.
//
// Design principles:
// - The product is a BLACK BOX, invoked exactly the way a customer's CI invokes it (the
//   packaged action bundle with INPUT_* env, always exit 0). No product code is imported.
// - The adapter only translates formats: tracking-plan rule -> TrackingRuleContract,
//   emitted events -> TestRunCapture, production-path sample -> ProductionBaseline (B4),
//   product ValidationResult -> the lab's DeterministicValidationResult.
// - Association is synthesized as ground-truth-high: the lab tests validation reasoning,
//   not network capture (that is covered by the product's own parity/live tests).
// - Supported rule kinds (mapped onto TrackingRuleContract): expectedSequence,
//   event_order (via the product's optional_events field — "if both occur, in this order"),
//   and required_properties (required single-event path: the lab's ground truth treats event
//   absence as a failure). Unsupported kinds (forbiddenWhen, stable_idempotency_key) surface
//   as `inconclusive` / `scope_unknown` with a "needs SME validation" note — never faked.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { DeterministicValidationResult } from "../types/qualgraphOutputs.ts";

const DEFAULT_ENGINE_HOME = "/Users/karthik/Claude/Projects/Qualiber";

type EngineRule = any;
type TelemetryEvidence = any;

export function engineHome(): string {
  return process.env.QUALIBER_HOME ?? DEFAULT_ENGINE_HOME;
}

export function engineAvailable(): { ok: boolean; reason?: string } {
  const bundle = join(engineHome(), "action", "dist", "index.js");
  return existsSync(bundle)
    ? { ok: true }
    : { ok: false, reason: `engine bundle not found at ${bundle} (set QUALIBER_HOME)` };
}

export async function runTelemetryTestValidation(
  input: { scenarioId: string; journeyId: string; telemetry: TelemetryEvidence },
  options: { workDir: string },
): Promise<DeterministicValidationResult> {
  const availability = engineAvailable();
  const rules: EngineRule[] = input.telemetry.rules ?? [];
  const results: DeterministicValidationResult["results"] = [];

  for (const rule of rules) {
    if (!availability.ok) {
      results.push(unsupportedResult(rule, `engine unavailable: ${availability.reason}`));
      continue;
    }
    const spec = engineSpec(rule);
    if (!spec) {
      results.push(unsupportedResult(rule,
        `rule type '${rule.ruleType ?? (rule.forbiddenWhen ? "forbidden_event" : "unknown")}' is not supported by the telemetrytest engine yet (Phase 2 candidate); needs SME validation`));
      continue;
    }
    results.push(runEngineRule(rule, spec, input, options.workDir));
  }

  return { mode: "advisory", results };
}

// ---------------------------------------------------------------------------------------------
// Rule-kind normalization: what path/optional/property shape does this rule compile to?
// ---------------------------------------------------------------------------------------------
export type EngineRuleSpec = {
  kind: "sequence" | "event_order" | "required_properties";
  expectedPath: string[];
  optionalEvents: string[];
  requiredProperties: Record<string, string[]>; // event -> property names
  expected: string[]; // the lab-facing "expected" strings
};

export function engineSpec(rule: EngineRule): EngineRuleSpec | null {
  if (Array.isArray(rule.expectedSequence) && rule.expectedSequence.length > 0) {
    return {
      kind: "sequence",
      expectedPath: rule.expectedSequence,
      optionalEvents: [],
      requiredProperties: normalizeProps(rule.requiredProperties, rule.expectedSequence),
      expected: rule.expectedSequence,
    };
  }
  // event_order: "if both occur, `after` must follow `before`" — the product's optional_events
  // field (Phase 2 fast-follow) expresses exactly this: neither event is required.
  if (rule.ruleType === "event_order" && rule.before && rule.after) {
    return {
      kind: "event_order",
      expectedPath: [rule.before, rule.after],
      optionalEvents: [rule.before, rule.after],
      requiredProperties: {},
      expected: [`${rule.after} after ${rule.before} (when both occur)`],
    };
  }
  // standalone required_properties: the lab's semantics (per ground truth) treat event absence
  // as a failure, so the single-event path stays REQUIRED.
  if (rule.ruleType === "required_properties" && rule.event && Array.isArray(rule.requiredProperties)) {
    return {
      kind: "required_properties",
      expectedPath: [rule.event],
      optionalEvents: [],
      requiredProperties: { [rule.event]: rule.requiredProperties },
      expected: rule.requiredProperties.map((prop: string) => `${rule.event}.${prop}`),
    };
  }
  return null;
}

/** Sequence rules carry props either keyed by event (storm) or as a flat list (KU). */
function normalizeProps(raw: unknown, path: string[]): Record<string, string[]> {
  if (!raw) return {};
  if (Array.isArray(raw)) {
    // flat list: the lab applies it loosely; scope it to every path event that carries data —
    // too aggressive for the engine, so skip flat lists on sequence rules (presence is the claim)
    return {};
  }
  const out: Record<string, string[]> = {};
  for (const [event, props] of Object.entries(raw as Record<string, unknown>)) {
    if (path.includes(event) && Array.isArray(props)) out[event] = props as string[];
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// One supported rule -> one real engine run.
// ---------------------------------------------------------------------------------------------
function runEngineRule(
  rule: EngineRule,
  spec: EngineRuleSpec,
  input: { scenarioId: string; journeyId: string; telemetry: TelemetryEvidence },
  workRoot: string,
): DeterministicValidationResult["results"][number] {
  const workDir = join(workRoot, sanitize(rule.ruleId));
  const outDir = join(workDir, "out");
  mkdirSync(workDir, { recursive: true });

  const emitted: any[] = input.telemetry.emittedEvents ?? [];
  const contractPath = join(workDir, "contract.json");
  const capturePath = join(workDir, "capture.json");
  writeFileSync(contractPath, JSON.stringify(buildContract(rule, spec, input.journeyId, emitted), null, 2));
  writeFileSync(capturePath, JSON.stringify(buildCapture(input, emitted), null, 2));

  const env: Record<string, string> = {
    ...process.env as Record<string, string>,
    INPUT_CAPTURE: capturePath,
    INPUT_CONTRACT: contractPath,
    INPUT_MODE: rule.mode === "observe" ? "observe" : "advisory",
    INPUT_OUT: outDir,
    // never inherit a real CI identity into a lab run
    GITHUB_RUN_ID: "", GITHUB_OUTPUT: "", GITHUB_STEP_SUMMARY: "",
  };
  const baseline = buildBaseline(rule, input);
  if (baseline) {
    const baselinePath = join(workDir, "baseline.json");
    writeFileSync(baselinePath, JSON.stringify(baseline, null, 2));
    env.INPUT_BASELINE = baselinePath;
  }

  const bundle = join(engineHome(), "action", "dist", "index.js");
  const spawn = spawnSync("node", [bundle], { env, encoding: "utf8", timeout: 120_000 });
  if (spawn.status !== 0) {
    return unsupportedResult(rule, `engine run failed unexpectedly (exit ${spawn.status}): ${(spawn.stderr || "").slice(0, 200)}`);
  }

  let report: any;
  try {
    report = JSON.parse(readFileSync(join(outDir, "report.json"), "utf8"));
  } catch {
    // not_run / tool_error paths write run-result.json only
    try {
      const run = JSON.parse(readFileSync(join(outDir, "run-result.json"), "utf8"));
      return unsupportedResult(rule, `engine did not validate: ${run.customerVisibleMessage ?? run.runStatus}`);
    } catch {
      return unsupportedResult(rule, "engine produced no readable output");
    }
  }
  return mapResult(rule, spec, report, emitted);
}

// ---------------------------------------------------------------------------------------------
// Format translation
// ---------------------------------------------------------------------------------------------

/** Lab tracking-plan rule + normalized spec -> approved TrackingRuleContract (types inferred from evidence). */
export function buildContract(rule: EngineRule, spec: EngineRuleSpec, journeyId: string, emitted: any[]): any {
  const requiredProperties: Record<string, Record<string, string>> = {};
  for (const [eventName, props] of Object.entries(spec.requiredProperties)) {
    const typed: Record<string, string> = {};
    for (const prop of props) typed[prop] = inferType(prop, emitted);
    requiredProperties[eventName] = typed;
  }
  return {
    rule_contract_version: `${rule.ruleId}_scenario_lab_v1`,
    rule_id: rule.ruleId,
    journey_id: journeyId,
    source: rule.source ?? "scenario-lab",
    owner: "scenario-lab",
    // an unapproved plan rule stays unapproved so the engine reports contract_unapproved honestly
    ...(rule.approved !== false && {
      approved_by: "scenario-lab-ground-truth",
      approved_at: "2026-07-01T00:00:00Z",
    }),
    mode: rule.mode === "observe" ? "observe" : "advisory",
    severity: rule.severity ?? "high",
    expected_path: spec.expectedPath,
    optional_events: spec.optionalEvents, // Phase 2 fast-follow: if-both-occur semantics
    required_properties: requiredProperties,
    known_unknowns: [],
  };
}

function inferType(prop: string, emitted: any[]): string {
  for (const event of emitted) {
    const value = event?.[prop];
    if (typeof value === "number") return "number";
    if (typeof value === "boolean") return "boolean";
    if (typeof value === "string") return "string";
  }
  return "string";
}

/** Flat lab events -> canonical TestRunCapture (association synthesized as ground-truth-high). */
export function buildCapture(input: { scenarioId: string; journeyId: string }, emitted: any[]): any {
  const testId = `scenario-lab::${input.scenarioId}`;
  const events = emitted.map((raw, index) => {
    const { event, ...properties } = raw;
    return {
      schemaVersion: "canonical_telemetry_event_v0.1",
      eventId: `evt_${sanitize(String(event))}_${index}`,
      collectorSeq: index,
      sourceEventName: String(event),
      canonicalEventName: String(event),
      journeyId: input.journeyId,
      testId,
      ciRunId: "scenario-lab",
      timestamp: new Date(1_750_000_000_000 + index * 1000).toISOString(),
      relTs: index * 1000,
      environment: "ci",
      platform: "web",
      properties,
      context: { browser: "chromium", collectorVersion: "scenario_lab_adapter_0.1" },
      associationConfidence: "high",
      associationScore: 1,
      associationReasons: ["scenario-lab ground truth"],
      associationSignals: { injected_test_id: true, within_window: true },
      associationBlockingEligible: true,
      primary: "validation_eligible",
      flags: ["associated"],
      eventClass: "associated",
      lineage: {
        collectorVersion: "scenario_lab_adapter_0.1",
        rawPayloadHash: `lab_${index}`,
        sourceEndpoint: "https://scenario-lab.local/v1/track",
        captureTs: index * 1000,
        normalizationTs: index * 1000,
        browserContextId: "scenario-lab",
      },
    };
  });
  return {
    schemaVersion: "test_run_capture_v0.1",
    testRunId: `scenario_lab_${sanitize(input.scenarioId)}`,
    testId,
    journeyId: input.journeyId,
    ciRunId: "scenario-lab",
    markers: [],
    events,
    summary: {
      schemaVersion: "collector_run_summary_v0.1",
      health: "healthy",
      eventsCaptured: events.length,
      eventsValidationEligible: events.length,
      eventsBackground: 0,
      eventsLate: 0,
      eventsOrphaned: 0,
      eventsUnknown: 0,
      interceptionErrors: 0,
      unsupportedBodyTypesObserved: [],
      captureStarted: true,
      captureEndedCleanly: true,
    },
  };
}

/** Production-path sample -> B4 event-signature baseline (advisory drift, confidence-banded). */
export function buildBaseline(rule: EngineRule, input: { journeyId: string; telemetry: TelemetryEvidence }): any | null {
  const paths: any[] = input.telemetry.productionPathSamples ?? [];
  if (paths.length === 0) return null;
  const top = [...paths].sort((a, b) => (b.frequency ?? 0) - (a.frequency ?? 0))[0];
  if (!Array.isArray(top?.path) || top.path.length === 0) return null;
  return {
    baseline_schema_version: "1.0",
    journey_id: input.journeyId,
    baseline_version: `scenario-lab-${input.telemetry.trackingPlanVersion ?? "prod"}`,
    captured_at: new Date(Date.now() - 86_400_000).toISOString(), // 1 day old
    source_system: "scenario-lab production-path-sample",
    capture_window: {
      start: new Date(Date.now() - 8 * 86_400_000).toISOString(),
      end: new Date(Date.now() - 86_400_000).toISOString(),
    },
    sample_size: 50_000,
    environment: "production",
    app_release_version: null,
    feature_flag_state: {},
    experiment_cohort: null,
    platform: "web",
    browser: "any",
    device: null,
    geography: null,
    test_user_exclusion_policy: "synthetic scenario data",
    sampling_rate: 1,
    baseline_owner: "scenario-lab",
    refresh_cadence_days: 7,
    staleness_threshold_days: 30,
    known_exclusions: [],
    event_signature: top.path.map((name: string) => ({ name, required_properties: [], occurrence: 1 })),
    sequence_signature: top.path,
  };
}

/** Product ValidationResult (report.json) -> the lab's per-rule result shape. */
export function mapResult(
  rule: EngineRule,
  spec: EngineRuleSpec,
  report: any,
  emitted: any[],
): DeterministicValidationResult["results"][number] {
  const result = report.result ?? {};
  const pack = report.pack ?? {};
  const findings: any[] = result.findings ?? [];
  const actual = emitted.map((event) => String(event.event));

  const evidence: string[] = findings.map((finding) =>
    [finding.type, finding.detail?.event, finding.detail?.note].filter(Boolean).join(": "));
  if (pack.validation_context) {
    evidence.push(
      `validator quality: ${pack.validation_context.validator_quality_band} (${pack.validation_context.validator_quality_score})`,
    );
  }
  if (pack.baseline_drift) {
    const drift = pack.baseline_drift;
    evidence.push(
      `production baseline (${drift.confidence.band}): missing_in_ci=[${drift.missing_in_ci.join(", ")}]`,
    );
  }
  evidence.push(`evidence pack: ${pack.evidence_pack_id ?? "n/a"}`);

  const status: "failed" | "passed" | "inconclusive" =
    result.validationStatus === "rule_violation_detected" ? "failed"
    : result.validationStatus === "inconclusive" ? "inconclusive"
    : "passed"; // pass or advisory(warnings-only)

  const primaryFinding = findings.find((finding) => finding.severity === "high" || finding.severity === "medium") ?? findings[0];
  const failureType: DeterministicValidationResult["results"][number]["failureType"] =
    status === "passed" ? "none"
    : status === "inconclusive" ? "scope_unknown"
    // required_properties rules report every failure as a schema problem (the lab's taxonomy:
    // a missing carrier event for a property rule is still a schema_mismatch)
    : spec.kind === "required_properties" ? "schema_mismatch"
    : primaryFinding?.type === "missing_required_event" ? "missing_event"
    : primaryFinding?.type === "wrong_order" ? "wrong_order"
    : primaryFinding?.type === "missing_required_property" || primaryFinding?.type === "property_type_mismatch" ? "schema_mismatch"
    : "missing_event";

  return {
    ruleId: rule.ruleId,
    source: rule.source ?? "scenario-lab",
    expected: spec.expected,
    actual,
    status,
    failureType,
    severity: rule.severity ?? "high",
    blockingAllowed: false, // engine invariant: nothing gates a build (ciBlocking hard-false)
    humanReviewRequired: true,
    evidence,
  };
}

function unsupportedResult(rule: EngineRule, note: string): DeterministicValidationResult["results"][number] {
  return {
    ruleId: rule.ruleId,
    source: rule.source ?? "scenario-lab",
    expected: rule.expectedSequence ?? [],
    actual: [],
    status: "inconclusive",
    failureType: "scope_unknown",
    severity: rule.severity ?? "high",
    blockingAllowed: false,
    humanReviewRequired: true,
    evidence: [note],
  };
}

function sanitize(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/g, "-");
}
