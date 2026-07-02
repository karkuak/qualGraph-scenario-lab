import { unsupportedClaimCheck } from "./unsupportedClaimCheck.ts";

export function boundedLanguageCheck(value: unknown): { compliant: boolean; unsupportedClaimCount: number; matches: string[] } {
  const result = unsupportedClaimCheck(value);
  return { compliant: result.count === 0, unsupportedClaimCount: result.count, matches: result.matches };
}
