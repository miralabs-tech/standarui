import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { BASE_DIR, MANIFEST_BASE } from "./files";
import {
  type ComponentManifest,
  diffManifests,
  type ManifestDiff,
  type Rename,
  renderDiff,
  restrictDiff,
} from "./manifest-diff";
import type { RegistryApi } from "./registry";

export function readBaseManifest(cwd: string): string | undefined {
  const file = path.join(cwd, BASE_DIR, MANIFEST_BASE);
  return existsSync(file) ? readFileSync(file, "utf8") : undefined;
}

export function compareApi(
  base: string,
  target: RegistryApi,
  installed: ReadonlySet<string>,
): ManifestDiff {
  const before = JSON.parse(base) as ComponentManifest;
  const after = JSON.parse(target.manifest) as ComponentManifest;
  const renames = (JSON.parse(target.renames) as { renames?: Rename[] }).renames ?? [];
  return restrictDiff(diffManifests(before, after, renames), installed);
}

export function renderApiChanges(diff: ManifestDiff): string | undefined {
  const text = renderDiff(diff).trimEnd();
  return text === "Aucun changement."
    ? undefined
    : `API changes for the installed components:\n${text}`;
}
