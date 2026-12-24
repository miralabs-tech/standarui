import { parseRef } from "./registry";
import type { RegistryItem } from "./registry-types";

export interface ItemRef {
  readonly registry: string;
  readonly name: string;
}

export interface ResolvedItem {
  readonly ref: ItemRef;
  readonly key: string;
  readonly item: RegistryItem;
}

export interface ResolveOptions {
  readonly defaultRegistry: string;
  readonly load: (ref: ItemRef) => Promise<RegistryItem>;
}

export function refKey(ref: ItemRef, defaultRegistry: string): string {
  return ref.registry === defaultRegistry ? ref.name : `${ref.registry}/${ref.name}`;
}

export function isOlder(version: string, than: string): boolean {
  const split = (value: string): [number[], string] => {
    const [, core = "", pre = ""] = /^([^-+]*)(?:-([^+]*))?/.exec(value) ?? [];
    return [core.split(".").map(Number), pre];
  };
  const [core, pre] = split(version);
  const [otherCore, otherPre] = split(than);
  for (const [index, part] of otherCore.entries()) {
    if (core[index] !== part) return (core[index] ?? 0) < part;
  }
  if (pre === "" || otherPre === "") return pre !== "" && otherPre === "";
  return pre.localeCompare(otherPre, "en", { numeric: true }) < 0;
}

export async function resolveItems(
  requested: readonly string[],
  options: ResolveOptions,
): Promise<ResolvedItem[]> {
  const visited = new Set<string>();
  const resolved: ResolvedItem[] = [];

  const visit = async (ref: ItemRef): Promise<void> => {
    const key = refKey(ref, options.defaultRegistry);
    if (visited.has(key)) return;
    visited.add(key);
    const item = await options.load(ref);
    for (const dependency of item.registryDependencies) {
      await visit(parseRef(dependency, options.defaultRegistry));
    }
    resolved.push({ ref, key, item });
  };

  for (const name of requested) await visit(parseRef(name, options.defaultRegistry));
  return resolved;
}
