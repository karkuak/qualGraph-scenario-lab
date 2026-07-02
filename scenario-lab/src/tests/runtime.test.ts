import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildCanonicalEvidence } from "../canonical/canonicalEvidence.ts";
import { loadScenarioPack } from "../runtime/loadScenarioPack.ts";
import { runScenario } from "../runtime/runScenario.ts";

const retail = fileURLToPath(new URL("../../scenario-packs/retail-checkout-payment-retry", import.meta.url));
const kindle = fileURLToPath(new URL("../../scenario-packs/kindle-unlimited-bookshelf-weblab-symphony", import.meta.url));

test("can load retail and KU packs", async () => {
  assert.equal((await loadScenarioPack(retail)).scenario.scenarioId, "retail-checkout-payment-retry");
  assert.equal((await loadScenarioPack(kindle)).scenario.scenarioId, "kindle-unlimited-bookshelf-weblab-symphony");
});

test("canonical evidence generated for each artifact category", async () => {
  const canonical = buildCanonicalEvidence(await loadScenarioPack(retail));
  assert.ok(canonical.requirement);
  assert.ok(canonical.change);
  assert.ok(canonical.testRun);
  assert.ok(canonical.telemetry);
  assert.ok(canonical.featureFlags);
  assert.ok(canonical.incidents);
  assert.ok(canonical.releaseEvidence);
});

test("scenario output files are created", async () => {
  const out = await mkdtemp(join(tmpdir(), "scenario-output-"));
  const result = await runScenario(retail, out);
  assert.equal(result.evaluationReport.pass, true);
  const { access } = await import("node:fs/promises");
  await access(join(out, "actual-impact-draft.json"));
  await access(join(out, "evaluation-report.md"));
  await rm(out, { recursive: true, force: true });
});
