import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readYaml } from "../runtime/fs.ts";

const capsulesDir = fileURLToPath(new URL("../../source-capsules", import.meta.url));

test("all source capsules validate", async () => {
  const files = (await readdir(capsulesDir)).filter((file) => file.endsWith(".yaml"));
  assert.equal(files.length, 12);
  for (const file of files) {
    const capsule = await readYaml<any>(join(capsulesDir, file));
    for (const key of ["sourceId", "sourceName", "sourceType", "domainFit", "artifactPatterns", "messinessPatterns", "licenseNotes", "reusePolicy", "sanitizationRequirements", "redistributionRisk", "recommendedScenarioUses"]) {
      assert.ok(key in capsule, `${file} missing ${key}`);
    }
  }
});
