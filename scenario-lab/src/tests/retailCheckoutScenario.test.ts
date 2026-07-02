import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runScenario } from "../runtime/runScenario.ts";

const retail = fileURLToPath(new URL("../../scenario-packs/retail-checkout-payment-retry", import.meta.url));

test("retail scenario passes threshold and snapshot essentials", async () => {
  const out = await mkdtemp(join(tmpdir(), "retail-output-"));
  const result = await runScenario(retail, out);
  assert.equal(result.evaluationReport.pass, true);
  assert.equal(result.evaluationReport.metrics.unsupportedClaimCount, 0);
  assert.ok(result.evaluationReport.metrics.deterministicCorrectness >= 0.9);
  assert.match(result.markdown, /payment_retry_sequence/);
  assert.match(result.markdown, /inventory hold/);
  await rm(out, { recursive: true, force: true });
});
