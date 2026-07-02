import type { DeterministicValidationResult } from "../types/qualgraphOutputs.ts";

export function runDeterministicValidation(telemetryEvidence: any): DeterministicValidationResult {
  const events = telemetryEvidence.emittedEvents ?? [];
  const names = events.map((event: any) => event.event);
  const results = telemetryEvidence.rules.map((rule: any) => {
    if (rule.forbiddenWhen) {
      const forbidden = names.includes(rule.forbiddenEvent);
      return {
        ruleId: rule.ruleId,
        source: rule.source,
        expected: [`${rule.forbiddenEvent} absent when ${rule.forbiddenWhen.property}=${rule.forbiddenWhen.value}`],
        actual: names,
        status: forbidden ? "failed" : "passed",
        failureType: forbidden ? "forbidden_event" : "none",
        severity: rule.severity ?? "high",
        blockingAllowed: false,
        humanReviewRequired: true,
        evidence: forbidden ? [`${rule.forbiddenEvent} observed for ${rule.forbiddenWhen.value}`] : ["forbidden event not observed"]
      };
    }
    if (rule.ruleType === "required_properties") {
      const event = events.find((candidate: any) => candidate.event === rule.event);
      const missing = (rule.requiredProperties ?? []).filter((property: string) => event && !(property in event));
      return {
        ruleId: rule.ruleId,
        source: rule.source,
        expected: (rule.requiredProperties ?? []).map((property: string) => `${rule.event}.${property}`),
        actual: event ? Object.keys(event) : [],
        status: !event || missing.length > 0 ? "failed" : "passed",
        failureType: !event || missing.length > 0 ? "schema_mismatch" : "none",
        severity: rule.severity ?? "high",
        blockingAllowed: false,
        humanReviewRequired: true,
        evidence: !event ? [`${rule.event} was not observed`] : missing.map((property: string) => `${property} missing from ${rule.event}`)
      };
    }
    if (rule.ruleType === "stable_idempotency_key") {
      const attempts = events.filter((event: any) => event.logicalPaymentId === rule.logicalPaymentId || event.event === "payment_authorization_attempt");
      const keys = [...new Set(attempts.map((event: any) => event.idempotency_key).filter(Boolean))];
      const status = keys.length === 1 && attempts.every((event: any) => event.idempotency_key) ? "passed" : "failed";
      return {
        ruleId: rule.ruleId,
        source: rule.source,
        expected: ["same logical payment retry reuses one stable idempotency_key"],
        actual: keys,
        status,
        failureType: status === "passed" ? "none" : "schema_mismatch",
        severity: rule.severity ?? "high",
        blockingAllowed: false,
        humanReviewRequired: true,
        evidence: status === "passed" ? ["stable idempotency key observed"] : ["idempotency key missing or inconsistent across authorization attempts"]
      };
    }
    if (rule.ruleType === "event_order") {
      const before = names.indexOf(rule.before);
      const after = names.indexOf(rule.after);
      const status = before >= 0 && after >= 0 && before < after ? "passed" : "failed";
      return {
        ruleId: rule.ruleId,
        source: rule.source,
        expected: [`${rule.before} before ${rule.after}`],
        actual: names,
        status,
        failureType: status === "passed" ? "none" : "wrong_order",
        severity: rule.severity ?? "high",
        blockingAllowed: false,
        humanReviewRequired: true,
        evidence: status === "passed" ? ["expected order observed"] : [`${rule.after} order relative to ${rule.before} is not supported by emitted events`]
      };
    }
    const expected = rule.expectedSequence ?? rule.expected ?? [];
    const missing = expected.find((name: string) => !names.includes(name));
    const status = missing ? (rule.allowScopeUnknown && String(missing).includes("library") ? "inconclusive" : "failed") : "passed";
    return {
      ruleId: rule.ruleId,
      source: rule.source,
      expected,
      actual: names,
      status,
      failureType: missing ? (status === "inconclusive" ? "scope_unknown" : "missing_event") : "none",
      severity: rule.severity ?? "high",
      blockingAllowed: false,
      humanReviewRequired: true,
      evidence: missing ? [`${missing} was not observed in CI emitted events`] : ["expected sequence observed"]
    };
  });
  return { mode: "advisory", results };
}
