import { access } from "node:fs/promises";
import { dirname, join, parse } from "node:path";
import { readJson } from "./fs.ts";
import type { ArtifactProvenance } from "../types/scenarioPack.ts";

export const coreArtifactPatterns = [
  "jira/*.json",
  "git/pr.json",
  "git/changed-files.txt",
  "git/ownership-map.yaml",
  "ci/*.json",
  "ci/*.xml",
  "tests/*.json",
  "tests/*.csv",
  "telemetry/*.json",
  "telemetry/*.ndjson",
  "flags/*.json",
  "observability/*.json",
  "observability/*.ndjson",
  "incidents/*.json",
  "release/*.md",
  "release/*.json",
  "ground-truth/*.json"
];

export function provenanceSidecarFor(relative: string): string {
  const parsed = parse(relative);
  return join(dirname(relative), `${parsed.name}.provenance.json`);
}

export async function loadProvenance(rootDir: string, relatives: string[]): Promise<Record<string, ArtifactProvenance>> {
  const provenance: Record<string, ArtifactProvenance> = {};
  for (const relative of relatives) {
    const sidecar = provenanceSidecarFor(relative);
    try {
      await access(join(rootDir, sidecar));
      provenance[relative] = await readJson(join(rootDir, sidecar));
    } catch {
      // Validation decides whether missing sidecars fail or warn.
    }
  }
  return provenance;
}

export function isCoreArtifact(relative: string): boolean {
  if (relative.endsWith(".provenance.json")) return false;
  return coreArtifactPatterns.some((pattern) => matchSimple(pattern, relative));
}

function matchSimple(pattern: string, relative: string): boolean {
  if (!pattern.includes("*")) return pattern === relative;
  const [prefix, suffix] = pattern.split("*");
  return relative.startsWith(prefix) && relative.endsWith(suffix);
}
