import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runAllScenarios, runScenario } from "../runtime/runScenario.ts";

const storm = fileURLToPath(new URL("../../scenario-packs/retail-checkout-payment-retry-storm", import.meta.url));
const packs = fileURLToPath(new URL("../../scenario-packs", import.meta.url));

test("retail flaky-ci variant runs and differs from base", async () => {
  const baseOut = await mkdtemp(join(tmpdir(), "storm-base-"));
  const variantOut = await mkdtemp(join(tmpdir(), "storm-flaky-"));
  await runScenario(storm, baseOut);
  await runScenario(storm, variantOut, { variant: "flaky-ci" });
  const base = await readFile(join(baseOut, "actual-release-evidence-pack.json"), "utf8");
  const variant = await readFile(join(variantOut, "actual-release-evidence-pack.json"), "utf8");
  assert.notEqual(base, variant);
  await rm(baseOut, { recursive: true, force: true });
  await rm(variantOut, { recursive: true, force: true });
});

test("run-all can include variants", async () => {
  const out = await mkdtemp(join(tmpdir(), "scenario-all-"));
  const summaries = await runAllScenarios(packs, out, { includeVariants: true });
  assert.equal(summaries.some((summary) => summary.scenarioId.includes(":flaky-ci")), true);
  await rm(out, { recursive: true, force: true });
});
