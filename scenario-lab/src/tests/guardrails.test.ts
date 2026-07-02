import assert from "node:assert/strict";
import { test } from "node:test";
import { boundedLanguageCheck } from "../guardrails/boundedLanguageCheck.ts";

for (const phrase of ["safe to release", "root cause confirmed", "100% coverage achieved", "run only these tests"]) {
  test(`${phrase} is flagged`, () => {
    assert.equal(boundedLanguageCheck({ phrase }).compliant, false);
  });
}

test("advisory outputs are allowed", () => {
  assert.equal(boundedLanguageCheck({ mode: "advisory", text: "recommended for review with high confidence" }).compliant, true);
});

test("human_release_process_required is allowed", () => {
  assert.equal(boundedLanguageCheck({ finalApproval: "human_release_process_required" }).compliant, true);
});
