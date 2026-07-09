import { createHash } from "node:crypto";
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { resolveContainedPath } from "./discoverExpectedValidation.ts";
import type { OriginalGoldenInventoryV1 } from "./originalGoldenInventory.ts";

export interface BlindReviewKitSummary {
  schema_version: "blind-adjudication-review-kit/v1";
  output_path: string;
  case_count: number;
  cases: Array<{
    case_id: string;
    tracking_plan_sha256: string;
    emitted_events_sha256: string;
  }>;
  excluded_artifacts: [
    "existing_expected_golden",
    "archived_expected_golden",
    "compiler_output",
    "oracle_output",
    "defect_mapping_implementation",
  ];
}

/**
 * Build a self-contained reviewer handoff containing public rules and evidence only.
 * Existing/archived goldens are never copied into the kit.
 */
export async function prepareBlindAdjudicationReview(
  repositoryRoot: string,
  inventory: OriginalGoldenInventoryV1,
  outputRelativePath: string,
): Promise<BlindReviewKitSummary> {
  const destination = resolveContainedPath(repositoryRoot, outputRelativePath);
  await assertDestinationAbsent(destination);
  const parent = dirname(destination);
  await mkdir(parent, { recursive: true });
  const staging = await mkdtemp(join(parent, `.${basename(destination)}.tmp-`));

  try {
    const cases: BlindReviewKitSummary["cases"] = [];
    for (const entry of inventory.entries) {
      const currentExpected = resolveContainedPath(
        repositoryRoot,
        entry.current_expected_path,
      );
      const packRoot = dirname(dirname(currentExpected));
      const trackingPlan = await readFile(
        join(packRoot, "telemetry/tracking-plan.json"),
      );
      const emittedEvents = await readFile(
        join(packRoot, "telemetry/ci-emitted-events.json"),
      );
      const caseRoot = join(staging, entry.case_id);
      await mkdir(caseRoot, { recursive: true });
      await writeFile(join(caseRoot, "tracking-plan.json"), trackingPlan, {
        flag: "wx",
      });
      await writeFile(join(caseRoot, "ci-emitted-events.json"), emittedEvents, {
        flag: "wx",
      });
      await writeJsonExclusive(
        join(caseRoot, "adjudication-worksheet.json"),
        worksheet(entry.case_id),
      );
      await writeFile(
        join(caseRoot, "REVIEW-INSTRUCTIONS.md"),
        caseInstructions(entry.case_id),
        { flag: "wx" },
      );
      cases.push({
        case_id: entry.case_id,
        tracking_plan_sha256: sha256(trackingPlan),
        emitted_events_sha256: sha256(emittedEvents),
      });
    }

    const summary: BlindReviewKitSummary = {
      schema_version: "blind-adjudication-review-kit/v1",
      output_path: outputRelativePath,
      case_count: cases.length,
      cases,
      excluded_artifacts: [
        "existing_expected_golden",
        "archived_expected_golden",
        "compiler_output",
        "oracle_output",
        "defect_mapping_implementation",
      ],
    };
    await writeJsonExclusive(join(staging, "review-manifest.json"), summary);
    await writeFile(join(staging, "README.md"), topLevelInstructions(), {
      flag: "wx",
    });
    await rename(staging, destination);
    return summary;
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    throw error;
  }
}

async function assertDestinationAbsent(path: string): Promise<void> {
  try {
    await lstat(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  throw new Error(`blind review destination already exists: ${path}`);
}

async function writeJsonExclusive(path: string, value: unknown): Promise<void> {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, {
    flag: "wx",
  });
}

function worksheet(caseId: string): Record<string, unknown> {
  return {
    worksheet_version: "golden-adjudication-worksheet/v1",
    case_id: caseId,
    phase: "blind_first_pass",
    reviewer: {
      id: "REQUIRED",
      role: "REQUIRED",
    },
    independence_attestation: {
      did_not_author_oracle_or_mapping_implementation: "REQUIRED_TRUE",
      did_not_view_compiler_or_oracle_output: "REQUIRED_TRUE",
      did_not_view_original_golden_before_first_pass: "REQUIRED_TRUE",
    },
    rule_refs: [],
    evidence_refs: [],
    adjudicated_outcomes: [],
    unprovable_reason_assertions: [],
    rationale: "REQUIRED",
    reviewer_completed_at: "REQUIRED_ISO_8601",
    reviewer_signature_or_approval_ref: "REQUIRED",
  };
}

function topLevelInstructions(): string {
  return `# Phase A Blind Golden Adjudication

This directory is the complete first-pass review surface. Do not open the Scenario Lab
repository, existing expected-validation files, archived goldens, compiler output, or
oracle output before completing and locking all four worksheets.

For each case:

1. Read only \`tracking-plan.json\` and \`ci-emitted-events.json\`.
2. Determine every failed or inconclusive rule outcome.
3. Record the full outcome identity, evidence/rule references, rationale, and the exact
   reason for every inconclusive result.
4. Complete the independence attestations and approval reference.
5. Lock or submit the worksheet before any original golden is revealed.

The second pass compares the locked first-pass judgment with the archived original and
records \`confirmed\` or an explicit \`corrected\` diff. Do not perform that reveal inside
this kit.
`;
}

function caseInstructions(caseId: string): string {
  return `# Blind Review: ${caseId}

Use only the two public inputs in this directory. Complete
\`adjudication-worksheet.json\` without consulting any expected answer.

Each outcome must identify:

- rule id;
- status: failed or inconclusive;
- failure type and relevant event/property detail;
- the rule and evidence locations supporting the judgment; and
- for inconclusive outcomes, the precise reason the rule cannot be proved.

Do not infer blocking authority. Every Phase A expected outcome remains non-blocking and
requires human review.
`;
}

function sha256(value: Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}
