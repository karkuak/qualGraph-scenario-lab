import assert from "node:assert/strict";
import { cp, mkdtemp, rm, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readJson } from "../runtime/fs.ts";
import { validateScenarioPack } from "../runtime/validateScenarioPack.ts";

const stormBase = fileURLToPath(new URL("../../scenario-packs/retail-checkout-payment-retry-storm/base", import.meta.url));

test("core artifacts require provenance in strict packs", async () => {
  const dir = await mkdtemp(join(tmpdir(), "strict-prov-"));
  await cp(stormBase, dir, { recursive: true });
  await unlink(join(dir, "telemetry/ci-emitted-events.provenance.json"));
  const result = await validateScenarioPack(dir);
  assert.equal(result.valid, false);
  assert.equal(result.errors.some((error) => error.code === "missing_provenance"), true);
  await rm(dir, { recursive: true, force: true });
});

test("provenance includes seedSources and syntheticEdits", async () => {
  const provenance = await readJson<any>(join(stormBase, "telemetry/ci-emitted-events.provenance.json"));
  assert.ok(provenance.seedSources.length > 0);
  assert.ok(provenance.syntheticEdits.length > 0);
  assert.equal(provenance.redistributionSafe, true);
});
