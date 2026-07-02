import assert from "node:assert/strict";
import { mkdtemp, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { validateScenarioPack } from "../runtime/validateScenarioPack.ts";

const retail = fileURLToPath(new URL("../../scenario-packs/retail-checkout-payment-retry", import.meta.url));
const kindle = fileURLToPath(new URL("../../scenario-packs/kindle-unlimited-bookshelf-weblab-symphony", import.meta.url));

test("retail pack validates", async () => {
  const result = await validateScenarioPack(retail);
  assert.equal(result.valid, true);
});

test("KU pack validates", async () => {
  const result = await validateScenarioPack(kindle);
  assert.equal(result.valid, true);
});

test("missing required artifact fails validation", async () => {
  const dir = await copyPack(retail);
  await unlink(join(dir, "telemetry/tracking-plan.json"));
  const result = await validateScenarioPack(dir);
  assert.equal(result.valid, false);
  assert.equal(result.errors.some((error) => error.code === "missing_required_artifact"), true);
  await rm(dir, { recursive: true, force: true });
});

test("malformed ground truth fails validation", async () => {
  const dir = await copyPack(retail);
  await writeFile(join(dir, "ground-truth/expected-impact-draft.json"), "{}");
  const result = await validateScenarioPack(dir);
  assert.equal(result.valid, false);
  assert.equal(result.errors.some((error) => error.code === "invalid_ground_truth" || error.code === "expected_output_missing_confidence_labels"), true);
  await rm(dir, { recursive: true, force: true });
});

async function copyPack(source: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "scenario-pack-"));
  const { cp } = await import("node:fs/promises");
  await cp(source, dir, { recursive: true });
  return dir;
}
