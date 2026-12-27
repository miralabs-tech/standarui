import { existsSync } from "node:fs";
import path from "node:path";

export type PackageJson = Record<string, unknown>;

const SECTIONS = ["dependencies", "devDependencies"] as const;

function minVersion(range: string): number[] | undefined {
  const match = /(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(range);
  if (match === null) return undefined;
  return [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)];
}

function isLower(presentRange: string, wantedRange: string): boolean {
  const a = minVersion(presentRange);
  const b = minVersion(wantedRange);
  if (a === undefined || b === undefined) return false;
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
  }
  return false;
}

export function mergeDependencies(
  pkg: PackageJson,
  wanted: Readonly<Record<string, string>>,
): { pkg: PackageJson; changed: string[]; lowPeers: string[] } {
  const next = structuredClone(pkg);
  const peers = (next.peerDependencies ?? {}) as Record<string, string>;
  const changed: string[] = [];
  const lowPeers: string[] = [];
  for (const name of Object.keys(wanted).sort()) {
    const range = wanted[name] as string;
    const isPeer = Object.hasOwn(peers, name);
    if (isPeer && isLower(peers[name] as string, range)) lowPeers.push(name);
    const section = SECTIONS.find((key) => {
      const entries = next[key] as Record<string, string> | undefined;
      return entries !== undefined && Object.hasOwn(entries, name);
    });
    if (section === undefined) {
      if (isPeer) continue;
      const entries = (next.dependencies ?? {}) as Record<string, string>;
      entries[name] = range;
      next.dependencies = entries;
      changed.push(name);
      continue;
    }
    const entries = next[section] as Record<string, string>;
    if (isLower(entries[name] as string, range)) {
      entries[name] = range;
      changed.push(name);
    }
  }
  const dependencies = next.dependencies as Record<string, string> | undefined;
  if (changed.length > 0 && dependencies !== undefined) {
    next.dependencies = Object.fromEntries(
      Object.keys(dependencies)
        .sort()
        .map((key) => [key, dependencies[key]]),
    );
  }
  return { pkg: next, changed, lowPeers };
}

export function detectInstaller(cwd: string): string {
  const lockfiles: ReadonlyArray<readonly [string, string]> = [
    ["bun.lock", "bun"],
    ["bun.lockb", "bun"],
    ["pnpm-lock.yaml", "pnpm"],
    ["yarn.lock", "yarn"],
    ["package-lock.json", "npm"],
  ];
  for (let dir = cwd; ; dir = path.dirname(dir)) {
    for (const [file, installer] of lockfiles) {
      if (existsSync(path.join(dir, file))) return installer;
    }
    if (existsSync(path.join(dir, ".git")) || dir === path.dirname(dir)) return "npm";
  }
}
