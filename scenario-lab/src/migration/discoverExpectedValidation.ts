import { readdir, realpath } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";

const EXPECTED_VALIDATION_SUFFIX =
  "ground-truth/expected-deterministic-validation.json";

const IGNORED_DIRECTORIES = new Set([
  ".git",
  "node_modules",
  "scenario-lab-output",
]);

/**
 * Discover committed deterministic-validation goldens without following symlinks.
 * Returned paths are stable, POSIX-style paths relative to corpusRoot.
 */
export async function discoverExpectedValidation(
  corpusRoot: string,
): Promise<string[]> {
  const root = await realpath(corpusRoot);
  const discovered: string[] = [];

  async function walk(relativeDirectory: string): Promise<void> {
    const directory = join(root, relativeDirectory);
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));

    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const child = join(relativeDirectory, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) await walk(child);
        continue;
      }
      if (!entry.isFile()) continue;

      const portable = child.split(sep).join("/");
      if (
        portable === EXPECTED_VALIDATION_SUFFIX ||
        portable.endsWith(`/${EXPECTED_VALIDATION_SUFFIX}`)
      ) {
        discovered.push(portable);
      }
    }
  }

  await walk(".");
  return discovered
    .map((path) => path.replace(/^\.\//, ""))
    .sort((left, right) => left.localeCompare(right));
}

export function resolveContainedPath(root: string, relativePath: string): string {
  if (isAbsolute(relativePath)) {
    throw new Error(`absolute path is not allowed: ${relativePath}`);
  }

  const candidate = join(root, relativePath);
  const fromRoot = relative(root, candidate);
  if (
    fromRoot === ".." ||
    fromRoot.startsWith(`..${sep}`) ||
    isAbsolute(fromRoot)
  ) {
    throw new Error(`path escapes configured root: ${relativePath}`);
  }
  return candidate;
}
