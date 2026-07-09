import { resolve } from "node:path";
import {
  loadOriginalGoldenInventory,
  verifyOriginalGoldenInventory,
} from "./migration/originalGoldenInventory.ts";
import { prepareBlindAdjudicationReview } from "./migration/prepareBlindAdjudicationReview.ts";
import { validateScenarioPack } from "./runtime/validateScenarioPack.ts";
import { runAllScenarios, runScenario } from "./runtime/runScenario.ts";

const [command, target, ...rest] = process.argv.slice(2);

async function main() {
  if (command === "migrate" && target === "verify-originals") {
    // --post-cutover: after generated-pack cutover the current pack path holds
    // compiled output (LLD §21.1); only the immutable archive is then checked.
    const postCutover = rest.includes("--post-cutover");
    const inventoryPath = rest.filter((arg) => !arg.startsWith("--"))[0];
    if (!inventoryPath) {
      usage();
      process.exitCode = 1;
      return;
    }
    const inventory = await loadOriginalGoldenInventory(resolve(inventoryPath));
    const summary = await verifyOriginalGoldenInventory(
      resolve("."),
      inventory,
      { requireCurrentMatch: !postCutover },
    );
    console.log(JSON.stringify(summary, null, 2));
    process.exitCode = summary.valid ? 0 : 1;
    return;
  }

  if (command === "migrate" && target === "prepare-adjudication-review") {
    const inventoryPath = rest[0];
    const outIndex = rest.indexOf("--out");
    const outValue = outIndex >= 0 ? rest[outIndex + 1] : undefined;
    const outputPath =
      outIndex >= 0
        ? outValue && !outValue.startsWith("--")
          ? outValue
          : undefined
        : "scenario-lab-output/phase-a-review";
    if (!inventoryPath || inventoryPath.startsWith("--") || !outputPath) {
      usage();
      process.exitCode = 1;
      return;
    }
    const inventory = await loadOriginalGoldenInventory(resolve(inventoryPath));
    const inventorySummary = await verifyOriginalGoldenInventory(
      resolve("."),
      inventory,
    );
    if (!inventorySummary.valid) {
      console.log(JSON.stringify(inventorySummary, null, 2));
      process.exitCode = 1;
      return;
    }
    const summary = await prepareBlindAdjudicationReview(
      resolve("."),
      inventory,
      outputPath,
    );
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  if (!command || !target || !["validate", "run", "run-all"].includes(command)) {
    usage();
    process.exitCode = 1;
    return;
  }
  if (command === "validate") {
    const summary = await validateScenarioPack(resolve(target));
    console.log(JSON.stringify(summary, null, 2));
    process.exitCode = summary.valid ? 0 : 1;
    return;
  }
  const outIndex = rest.indexOf("--out");
  const variantIndex = rest.indexOf("--variant");
  const engineIndex = rest.indexOf("--engine");
  const out = outIndex >= 0 ? rest[outIndex + 1] : "scenario-lab-output";
  const variant = variantIndex >= 0 ? rest[variantIndex + 1] : undefined;
  const engine = engineIndex >= 0 ? rest[engineIndex + 1] as "simulated" | "telemetrytest" : "simulated";
  if (command === "run") {
    const result = await runScenario(resolve(target), resolve(out), { variant, engine });
    console.log(JSON.stringify({
      scenarioId: result.pack.scenario.scenarioId,
      engine,
      pass: result.evaluationReport.pass,
      overallScore: result.evaluationReport.overallScore,
      output: resolve(out)
    }, null, 2));
    return;
  }
  const summaries = await runAllScenarios(resolve(target), resolve(out), { includeVariants: rest.includes("--include-variants"), engine });
  console.log(JSON.stringify(summaries, null, 2));
}

function usage() {
  console.log("Usage:");
  console.log("  npm run scenario-lab -- validate <scenario-pack>");
  console.log("  npm run scenario-lab -- run <scenario-pack> --out <dir> [--engine simulated|telemetrytest]");
  console.log("  npm run scenario-lab -- run-all <scenario-packs-dir> --out <dir>");
  console.log("  npm run scenario-lab -- migrate verify-originals <inventory> [--post-cutover]");
  console.log("  npm run scenario-lab -- migrate prepare-adjudication-review <inventory> --out <dir>");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
