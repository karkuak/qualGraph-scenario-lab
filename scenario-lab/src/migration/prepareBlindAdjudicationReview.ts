import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path";
import { resolveContainedPath } from "./discoverExpectedValidation.ts";
import { sha256Hex } from "./hash.ts";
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
    "defect_derived_evidence_fields",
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
  const repositoryReal = await realpath(repositoryRoot);
  const destination = resolveContainedPath(repositoryReal, outputRelativePath);
  await assertDestinationAbsent(destination);
  const parent = dirname(destination);
  await mkdir(parent, { recursive: true });
  const staging = await mkdtemp(join(parent, `.${basename(destination)}.tmp-`));

  try {
    const cases: BlindReviewKitSummary["cases"] = [];
    for (const entry of inventory.entries) {
      const currentExpected = resolveContainedPath(
        repositoryReal,
        entry.current_expected_path,
      );
      const packRoot = dirname(dirname(currentExpected));
      const trackingPlan = await readPublicEvidenceFile(
        repositoryReal,
        join(packRoot, "telemetry/tracking-plan.json"),
      );
      const emittedEvents = sanitizeEmittedEvents(
        await readPublicEvidenceFile(
          repositoryReal,
          join(packRoot, "telemetry/ci-emitted-events.json"),
        ),
        entry.case_id,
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
        tracking_plan_sha256: sha256Hex(trackingPlan),
        emitted_events_sha256: sha256Hex(emittedEvents),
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
        "defect_derived_evidence_fields",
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

/**
 * Read a public evidence file for the kit: never a symlink, parent contained in
 * the repository root. Mirrors verifyEntryFile so a symlinked telemetry file
 * cannot exfiltrate arbitrary content into the reviewer surface.
 */
async function readPublicEvidenceFile(
  repositoryRoot: string,
  path: string,
): Promise<Buffer> {
  const stat = await lstat(path);
  if (stat.isSymbolicLink()) {
    throw new Error(`public evidence file cannot be a symlink: ${path}`);
  }
  if (!stat.isFile()) {
    throw new Error(`public evidence file is not a regular file: ${path}`);
  }
  const parentReal = await realpath(dirname(path));
  const fromRoot = relative(repositoryRoot, parentReal);
  if (
    fromRoot === ".." ||
    fromRoot.startsWith(`..${sep}`) ||
    isAbsolute(fromRoot)
  ) {
    throw new Error(`public evidence file escapes repository root: ${path}`);
  }
  return readFile(path);
}

/**
 * The legacy emitted-events files carry a defect-derived `missing` array that
 * names the injected answer. The blind first pass must never see it: the kit
 * re-emits `{ events }` only (LLD §2 — generated bundles never carry it either).
 */
function sanitizeEmittedEvents(raw: Uint8Array, caseId: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw).toString("utf8"));
  } catch {
    throw new Error(`emitted events for ${caseId} are not valid JSON`);
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Array.isArray((parsed as Record<string, unknown>).events)
  ) {
    throw new Error(`emitted events for ${caseId} must contain an events array`);
  }
  const events = (parsed as { events: unknown[] }).events;
  return `${JSON.stringify({ events }, null, 2)}\n`;
}

// Field names align with GoldenAdjudicationRecordV1 (Phase A LLD §14.0) so the
// second pass is a transcription, not a translation. Attestations are temporal
// at-review-time facts: a solo operator may author the oracle/mapping later.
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
      had_not_authored_oracle_or_mapping_implementation_at_review_time:
        "REQUIRED_TRUE",
      had_not_viewed_compiler_or_oracle_output_at_review_time: "REQUIRED_TRUE",
      did_not_view_original_golden_before_first_pass: "REQUIRED_TRUE",
    },
    rule_refs: [],
    evidence_refs: [],
    adjudicated_outcomes: [],
    unprovable_reason_assertions: [],
    rationale: "REQUIRED",
    reviewed_at: "REQUIRED_ISO_8601",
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
