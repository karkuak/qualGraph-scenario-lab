import { lstat, readFile, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, sep } from "node:path";
import { readJson } from "../runtime/fs.ts";
import { sha256Hex } from "./hash.ts";
import {
  discoverExpectedValidation,
  resolveContainedPath,
} from "./discoverExpectedValidation.ts";

export interface OriginalGoldenInventoryEntryV1 {
  case_id: string;
  current_expected_path: string;
  archive_path: string;
  sha256: string;
}

export interface OriginalGoldenInventoryV1 {
  schema_version: "original-golden-inventory/v1";
  captured_from_revision: string;
  corpus_root: string;
  entries: OriginalGoldenInventoryEntryV1[];
}

export interface OriginalGoldenInventoryIssue {
  code:
    | "invalid_inventory"
    | "incomplete_inventory"
    | "duplicate_entry"
    | "unsafe_path"
    | "missing_file"
    | "symlink_not_allowed"
    | "archive_hash_mismatch"
    | "current_hash_mismatch";
  message: string;
  case_id?: string;
  path?: string;
}

export interface OriginalGoldenInventorySummary {
  valid: boolean;
  complete_inventory: boolean;
  checked_entries: number;
  errors: OriginalGoldenInventoryIssue[];
}

export async function loadOriginalGoldenInventory(
  path: string,
): Promise<OriginalGoldenInventoryV1> {
  const value = await readJson<unknown>(path);
  assertInventoryShape(value);
  return value;
}

/**
 * Verify the immutable A0 archive and, before cutover, its byte identity with
 * the current hand-authored goldens.
 */
export async function verifyOriginalGoldenInventory(
  repositoryRoot: string,
  inventory: OriginalGoldenInventoryV1,
  options: { requireCurrentMatch?: boolean } = {},
): Promise<OriginalGoldenInventorySummary> {
  const errors: OriginalGoldenInventoryIssue[] = [];
  const requireCurrentMatch = options.requireCurrentMatch ?? true;
  const repositoryReal = await realpath(repositoryRoot);

  const caseIds = new Set<string>();
  const currentPaths = new Set<string>();
  const archivePaths = new Set<string>();
  for (const entry of inventory.entries) {
    if (
      caseIds.has(entry.case_id) ||
      currentPaths.has(entry.current_expected_path) ||
      archivePaths.has(entry.archive_path)
    ) {
      errors.push({
        code: "duplicate_entry",
        message: `duplicate case or path in inventory: ${entry.case_id}`,
        case_id: entry.case_id,
      });
    }
    caseIds.add(entry.case_id);
    currentPaths.add(entry.current_expected_path);
    archivePaths.add(entry.archive_path);
  }

  let completeInventory = false;
  try {
    const corpusPath = resolveContainedPath(repositoryReal, inventory.corpus_root);
    const discovered = await discoverExpectedValidation(corpusPath);
    const expected = inventory.entries
      .map((entry) =>
        relative(
          corpusPath,
          resolveContainedPath(repositoryReal, entry.current_expected_path),
        )
          .split(sep)
          .join("/"),
      )
      .sort((left, right) => left.localeCompare(right));
    completeInventory =
      discovered.length === expected.length &&
      discovered.every((path, index) => path === expected[index]);
    if (!completeInventory) {
      errors.push({
        code: "incomplete_inventory",
        message: `discovered [${discovered.join(", ")}], inventoried [${expected.join(", ")}]`,
      });
    }
  } catch (error) {
    errors.push({
      code: "unsafe_path",
      message: error instanceof Error ? error.message : String(error),
      path: inventory.corpus_root,
    });
  }

  for (const entry of inventory.entries) {
    await verifyEntryFile(
      repositoryReal,
      entry,
      "archive",
      entry.archive_path,
      errors,
    );
    if (requireCurrentMatch) {
      await verifyEntryFile(
        repositoryReal,
        entry,
        "current",
        entry.current_expected_path,
        errors,
      );
    }
  }

  return {
    valid: completeInventory && errors.length === 0,
    complete_inventory: completeInventory,
    checked_entries: inventory.entries.length,
    errors,
  };
}

async function verifyEntryFile(
  repositoryRoot: string,
  entry: OriginalGoldenInventoryEntryV1,
  kind: "archive" | "current",
  relativePath: string,
  errors: OriginalGoldenInventoryIssue[],
): Promise<void> {
  let candidate: string;
  try {
    candidate = resolveContainedPath(repositoryRoot, relativePath);
  } catch (error) {
    errors.push({
      code: "unsafe_path",
      message: error instanceof Error ? error.message : String(error),
      case_id: entry.case_id,
      path: relativePath,
    });
    return;
  }

  let stat;
  try {
    stat = await lstat(candidate);
  } catch (error) {
    errors.push({
      code: "missing_file",
      message: `${kind} golden unavailable: ${
        error instanceof Error ? error.message : String(error)
      }`,
      case_id: entry.case_id,
      path: relativePath,
    });
    return;
  }
  if (stat.isSymbolicLink()) {
    errors.push({
      code: "symlink_not_allowed",
      message: `${kind} golden cannot be a symlink`,
      case_id: entry.case_id,
      path: relativePath,
    });
    return;
  }
  if (!stat.isFile()) {
    errors.push({
      code: "missing_file",
      message: `${kind} golden is not a regular file`,
      case_id: entry.case_id,
      path: relativePath,
    });
    return;
  }

  try {
    const parentReal = await realpath(dirname(candidate));
    const fromRoot = relative(repositoryRoot, parentReal);
    if (
      fromRoot === ".." ||
      fromRoot.startsWith(`..${sep}`) ||
      isAbsolute(fromRoot)
    ) {
      throw new Error("parent directory escapes repository root");
    }
  } catch (error) {
    errors.push({
      code: "unsafe_path",
      message: error instanceof Error ? error.message : String(error),
      case_id: entry.case_id,
      path: relativePath,
    });
    return;
  }

  try {
    const actual = sha256Hex(await readFile(candidate));
    if (actual !== entry.sha256) {
      errors.push({
        code:
          kind === "archive"
            ? "archive_hash_mismatch"
            : "current_hash_mismatch",
        message: `${kind} hash ${actual} does not match captured hash ${entry.sha256}`,
        case_id: entry.case_id,
        path: relativePath,
      });
    }
  } catch (error) {
    errors.push({
      code: "missing_file",
      message: `${kind} golden unavailable: ${
        error instanceof Error ? error.message : String(error)
      }`,
      case_id: entry.case_id,
      path: relativePath,
    });
  }
}

function assertInventoryShape(
  value: unknown,
): asserts value is OriginalGoldenInventoryV1 {
  if (!value || typeof value !== "object") {
    throw new Error("original-golden inventory must be an object");
  }
  const record = value as Record<string, unknown>;
  if (record.schema_version !== "original-golden-inventory/v1") {
    throw new Error("unsupported original-golden inventory schema_version");
  }
  if (
    typeof record.captured_from_revision !== "string" ||
    record.captured_from_revision.length === 0 ||
    typeof record.corpus_root !== "string" ||
    record.corpus_root.length === 0 ||
    !Array.isArray(record.entries) ||
    record.entries.length === 0
  ) {
    throw new Error("invalid original-golden inventory metadata");
  }

  for (const [index, item] of record.entries.entries()) {
    if (!item || typeof item !== "object") {
      throw new Error(`inventory entry ${index} must be an object`);
    }
    const entry = item as Record<string, unknown>;
    for (const field of [
      "case_id",
      "current_expected_path",
      "archive_path",
      "sha256",
    ]) {
      if (typeof entry[field] !== "string" || entry[field].length === 0) {
        throw new Error(`inventory entry ${index} has invalid ${field}`);
      }
    }
    if (!/^[a-f0-9]{64}$/.test(String(entry.sha256))) {
      throw new Error(`inventory entry ${index} has invalid sha256`);
    }
    const unknown = Object.keys(entry).filter(
      (key) =>
        ![
          "case_id",
          "current_expected_path",
          "archive_path",
          "sha256",
        ].includes(key),
    );
    if (unknown.length > 0) {
      throw new Error(
        `inventory entry ${index} has unknown fields: ${unknown.join(", ")}`,
      );
    }
  }

  const unknown = Object.keys(record).filter(
    (key) =>
      ![
        "schema_version",
        "captured_from_revision",
        "corpus_root",
        "entries",
      ].includes(key),
  );
  if (unknown.length > 0) {
    throw new Error(`inventory has unknown fields: ${unknown.join(", ")}`);
  }
}
