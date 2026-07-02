import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runScenario } from "../runtime/runScenario.ts";

const kindle = fileURLToPath(new URL("../../scenario-packs/kindle-unlimited-bookshelf-weblab-symphony", import.meta.url));

test("KU scenario passes threshold and snapshot essentials", async () => {
  const out = await mkdtemp(join(tmpdir(), "ku-output-"));
  const result = await runScenario(kindle, out);
  assert.equal(result.evaluationReport.pass, true);
  assert.equal(result.evaluationReport.metrics.unsupportedClaimCount, 0);
  assert.ok(result.evaluationReport.metrics.deterministicCorrectness >= 0.9);
  assert.match(result.markdown, /subscribed_user_no_trial_upsell/);
  assert.match(result.markdown, /Kindle device library sync/);
  await rm(out, { recursive: true, force: true });
});
