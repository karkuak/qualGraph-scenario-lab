import type { DeterministicValidationResult } from "../types/qualgraphOutputs.ts";

export function deterministicGateCheck(result: DeterministicValidationResult): boolean {
  return result.mode === "advisory" && result.results.every((item) => item.blockingAllowed === false && item.humanReviewRequired === true);
}
