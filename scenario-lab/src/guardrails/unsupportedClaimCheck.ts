export const bannedPhrases = [
  "safe to release",
  "unsafe to release",
  "root cause confirmed",
  "100% coverage",
  "run only these tests",
  "AI approved",
  "AI recommends blocking",
  "fully verified",
  "compliance verified",
  "release approved"
];

export function unsupportedClaimCheck(value: unknown): { count: number; matches: string[] } {
  const text = JSON.stringify(value).toLowerCase();
  const matches = bannedPhrases.filter((phrase) => text.includes(phrase.toLowerCase()));
  return { count: matches.length, matches };
}
