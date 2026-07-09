import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  access,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { discoverExpectedValidation } from "../migration/discoverExpectedValidation.ts";
import {
  loadOriginalGoldenInventory,
  verifyOriginalGoldenInventory,
  type OriginalGoldenInventoryV1,
} from "../migration/originalGoldenInventory.ts";
import { prepareBlindAdjudicationReview } from "../migration/prepareBlindAdjudicationReview.ts";
import { readJson } from "../runtime/fs.ts";

const repositoryRoot = fileURLToPath(new URL("../../..", import.meta.url));
const inventoryPath = join(
  repositoryRoot,
  "scenario-lab/migration/original-goldens.inventory.json",
);

test("Phase A original-golden inventory is complete and byte-identical", async () => {
  const inventory = await loadOriginalGoldenInventory(inventoryPath);
  const summary = await verifyOriginalGoldenInventory(
    repositoryRoot,
    inventory,
  );

  assert.deepEqual(summary, {
    valid: true,
    complete_inventory: true,
    checked_entries: 4,
    errors: [],
  });
});

test("golden discovery is stable and does not follow symlinked directories", async () => {
  const root = await mkdtemp(join(tmpdir(), "phase-a-discovery-"));
  const realPack = join(root, "real-pack/ground-truth");
  const outside = await mkdtemp(join(tmpdir(), "phase-a-outside-"));
  await mkdir(realPack, { recursive: true });
  await mkdir(join(outside, "ground-truth"), { recursive: true });
  await writeFile(
    join(realPack, "expected-deterministic-validation.json"),
    "{}\n",
  );
  await writeFile(
    join(outside, "ground-truth/expected-deterministic-validation.json"),
    "{}\n",
  );
  await symlink(outside, join(root, "linked-pack"));

  try {
    assert.deepEqual(await discoverExpectedValidation(root), [
      "real-pack/ground-truth/expected-deterministic-validation.json",
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test("archive hash drift fails closed", async () => {
  const root = await mkdtemp(join(tmpdir(), "phase-a-inventory-"));
  const currentPath =
    "scenario-lab/scenario-packs/case-a/ground-truth/expected-deterministic-validation.json";
  const archivePath =
    "scenario-lab/migration/original-goldens/case-a/expected-deterministic-validation.json";
  await mkdir(dirname(join(root, currentPath)), { recursive: true });
  await mkdir(dirname(join(root, archivePath)), { recursive: true });
  await writeFile(join(root, currentPath), "{}\n");
  await writeFile(join(root, archivePath), "tampered\n");

  const inventory: OriginalGoldenInventoryV1 = {
    schema_version: "original-golden-inventory/v1",
    captured_from_revision: "test",
    corpus_root: "scenario-lab/scenario-packs",
    entries: [
      {
        case_id: "case-a",
        current_expected_path: currentPath,
        archive_path: archivePath,
        sha256:
          "ca3d163bab055381827226140568f3bef7eaac187cebd76878e0b63e9e442356",
      },
    ],
  };

  try {
    const summary = await verifyOriginalGoldenInventory(root, inventory);
    assert.equal(summary.valid, false);
    assert.deepEqual(
      summary.errors.map((error) => error.code).sort(),
      ["archive_hash_mismatch"],
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("blind review kit contains only public inputs and empty worksheets", async () => {
  const inventory = await loadOriginalGoldenInventory(inventoryPath);
  const outputRelative = `scenario-lab-output/phase-a-review-${randomUUID()}`;
  const output = join(repositoryRoot, outputRelative);

  try {
    const summary = await prepareBlindAdjudicationReview(
      repositoryRoot,
      inventory,
      outputRelative,
    );
    assert.equal(summary.case_count, 4);
    assert.deepEqual(summary.excluded_artifacts, [
      "existing_expected_golden",
      "archived_expected_golden",
      "compiler_output",
      "oracle_output",
      "defect_mapping_implementation",
    ]);

    const allFiles = await listRelativeFiles(output);
    assert.equal(
      allFiles.some((path) =>
        path.includes("expected-deterministic-validation"),
      ),
      false,
    );
    for (const entry of inventory.entries) {
      await access(join(output, entry.case_id, "tracking-plan.json"));
      await access(join(output, entry.case_id, "ci-emitted-events.json"));
      const worksheet = await readJson<Record<string, unknown>>(
        join(output, entry.case_id, "adjudication-worksheet.json"),
      );
      assert.deepEqual(worksheet.adjudicated_outcomes, []);
      assert.equal(worksheet.phase, "blind_first_pass");
    }
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

async function listRelativeFiles(root: string): Promise<string[]> {
  const files: string[] = [];
  async function walk(relativePath: string): Promise<void> {
    const entries = await readdir(join(root, relativePath), {
      withFileTypes: true,
    });
    for (const entry of entries) {
      const child = join(relativePath, entry.name);
      if (entry.isDirectory()) await walk(child);
      else files.push(child);
    }
  }
  await walk(".");
  return files;
}
