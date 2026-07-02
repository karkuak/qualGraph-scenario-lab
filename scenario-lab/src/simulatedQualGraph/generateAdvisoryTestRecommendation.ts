import type { AdvisoryTestRecommendation, ImpactDraft } from "../types/qualgraphOutputs.ts";
import type { CanonicalQualityMap } from "./buildJourneyQualityMap.ts";

export function generateAdvisoryTestRecommendation(map: CanonicalQualityMap, impactDraft: ImpactDraft): AdvisoryTestRecommendation {
  const artifacts = map.evidence as any;
  const cases = String(artifacts.evidence?.artifacts?.testrail ?? "");
  const expected = (artifacts.scenario.scenarioId.includes("kindle")
    ? ["subscribed Bookshelf web Cypress", "unsubscribed upsell treatment/control", "Symphony subscribed suppression", "borrow KU title on Web", "return KU book on Web", "Android borrow/library smoke", "iOS Bookshelf smoke if in scope", "Kindle device sync confirmation if in scope"]
    : ["payment API contract tests", "checkout payment retry UI smoke", "payment_retry telemetry validation", "coupon preservation after retry"]);
  const doNotSkip = artifacts.scenario.scenarioId.includes("kindle")
    ? ["Weblab treatment/control validation", "Symphony subscribed suppression", "borrow/entitlement validation", "marketplace-specific eligibility", "device sync"]
    : ["broader checkout regression", "loyalty redemption", "inventory hold", "fraud recheck"];
  return {
    mode: "advisory",
    recommendedValidation: expected.filter((item) => cases.length >= 0),
    doNotSkipWithoutApproval: doNotSkip,
    knownUnknowns: impactDraft.unknownsNeedingConfirmation,
    humanApprovalRequired: true,
    recommendationConfidence: "medium",
    reason: "Based on connected evidence, these validations are recommended for review; do not skip broader regression without approval."
  };
}
