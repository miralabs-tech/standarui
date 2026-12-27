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

const ITEM_SECTIONS = ["components", "effects", "site", "shared"] as const;

type Sections = Partial<Record<(typeof ITEM_SECTIONS)[number], Record<string, unknown>>>;

export function advanceManifest(
  base: string,
  target: RegistryApi,
  installed: readonly string[],
  updated: ReadonlySet<string>,
): string {
  const held = installed.filter((key) => !updated.has(key));
  if (held.length === 0) return target.manifest;
  const before = JSON.parse(base) as Sections;
  const after = JSON.parse(target.manifest) as Sections;
  for (const section of ITEM_SECTIONS) {
    for (const name of held) {
      const entry = before[section]?.[name];
      if (entry === undefined) {
        delete after[section]?.[name];
        continue;
      }
      const entries = after[section] ?? {};
      entries[name] = entry;
      after[section] = entries;
    }
  }
  // The new name of a component held back must stay unknown, or its rename reads as a removal.
  const renamed = new Set(held);
  for (const { kind, from, to } of (JSON.parse(target.renames) as { renames?: Rename[] }).renames ??
    []) {
    if (kind !== "component" || !renamed.has(from)) continue;
    renamed.add(to);
    if (before.components?.[to] === undefined && !updated.has(to)) delete after.components?.[to];
  }
  return `${JSON.stringify(after, null, 2)}\n`;
}

export function renderApiChanges(diff: ManifestDiff): string | undefined {
  const text = renderDiff(diff).trimEnd();
  return text === "Aucun changement."
    ? undefined
    : `API changes for the installed components:\n${text}`;
}
