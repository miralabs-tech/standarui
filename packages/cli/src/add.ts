import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_REGISTRY, type StandaruiConfig } from "./config";
import type { CliContext } from "./context";
import { planDependencies } from "./dependencies";
import { CliError } from "./errors";
import {
  BASE_DIR,
  backUp,
  createFilePlanner,
  MANIFEST_BASE,
  type PlannedFile,
  RENAMES_BASE,
  toLf,
  write,
} from "./files";
import { LOCK_FILE, lockedFiles, readLockfile, serializeLockfile } from "./lockfile";
import { createRegistryClient } from "./registry";
import { isOlder, resolveItems } from "./resolve";

export interface InstallOptions {
  readonly overwrite: boolean;
  readonly install: boolean;
  readonly registry: string | undefined;
  readonly version: string;
}

function losesEdits(file: PlannedFile): boolean {
  if (!existsSync(file.target)) return false;
  const local = toLf(readFileSync(file.target, "utf8"));
  if (local === toLf(file.content)) return false;
  return !existsSync(file.base) || local !== toLf(readFileSync(file.base, "utf8"));
}

export async function installItems(
  context: CliContext,
  config: StandaruiConfig,
  names: readonly string[],
  options: InstallOptions,
): Promise<void> {
  const { cwd } = context;
  const lock = readLockfile(cwd);
  const client = createRegistryClient(context, config, options.version, options.registry);

  const closure = await resolveItems(names, {
    defaultRegistry: DEFAULT_REGISTRY,
    load: (ref) => client.loadItem(ref.registry, ref.name),
  });
  const resolved = options.overwrite
    ? closure
    : closure.filter(({ key }) => lock.items[key] === undefined);
  const stale = options.overwrite
    ? []
    : closure.flatMap(({ key, item }) => {
        const from = lock.items[key]?.version;
        return from !== undefined && isOlder(from, item.version)
          ? [{ key, from, to: item.version }]
          : [];
      });
  const reportStale = (): void => {
    if (stale.length === 0) return;
    const behind = stale.map(({ key, from, to }) => `${key} ${from} -> ${to}`).join(", ");
    context.out(`Installed items behind the registry: ${behind}`);
    context.out(`  Update them with: standarui update ${stale.map(({ key }) => key).join(" ")}`);
  };
  if (resolved.length === 0) {
    context.out("Nothing to add: every requested item is already installed.");
    reportStale();
    return;
  }

  const planFiles = createFilePlanner(cwd, config, client);
  const planned = new Map<string, PlannedFile[]>();
  for (const { key, item } of resolved) planned.set(key, await planFiles(key, item));

  if (!options.overwrite) {
    const owned = lockedFiles(lock);
    const conflicts = [...planned.values()]
      .flat()
      .filter((file) => existsSync(file.target) && !owned.has(file.lockKey))
      .map((file) => path.relative(cwd, file.target).split(path.sep).join("/"));
    if (conflicts.length > 0) {
      throw new CliError(
        `refusing to overwrite files standarui did not write (pass --overwrite to replace them):\n${conflicts.map((file) => `  ${file}`).join("\n")}`,
      );
    }
  }

  const wanted: Record<string, string> = {};
  for (const { item } of resolved) Object.assign(wanted, item.dependencies ?? {});
  const dependencies = planDependencies(context, wanted);

  const manifestBase = path.join(cwd, BASE_DIR, MANIFEST_BASE);
  const api =
    resolved.some(({ ref }) => ref.registry === DEFAULT_REGISTRY) && !existsSync(manifestBase)
      ? await client.loadApi(DEFAULT_REGISTRY)
      : undefined;

  const lost = options.overwrite ? [...planned.values()].flat().filter(losesEdits) : [];
  const backup =
    lost.length === 0
      ? undefined
      : backUp(
          cwd,
          lost.map(({ lockKey, target }) => ({ lockKey, file: target })),
        );

  let fileCount = 0;
  for (const { key, ref, item } of resolved) {
    const locked: Record<string, string> = {};
    for (const file of planned.get(key) ?? []) {
      write(file.target, file.content);
      write(file.base, file.content);
      locked[file.lockKey] = file.sha256;
      fileCount += 1;
    }
    lock.items[key] = { source: ref.registry, version: item.version, files: locked };
  }
  if (api !== undefined) {
    write(manifestBase, api.manifest);
    write(path.join(cwd, BASE_DIR, RENAMES_BASE), api.renames);
  }
  write(path.join(cwd, LOCK_FILE), serializeLockfile(lock));
  dependencies.apply(options.install);

  const styles = resolved
    .flatMap(({ key }) => planned.get(key) ?? [])
    .filter((file) => file.lockKey.startsWith("styles/"))
    .map((file) => path.relative(cwd, file.target).split(path.sep).join("/"));
  context.out(`Added ${resolved.length} item(s), ${fileCount} file(s).`);
  context.out(`  items: ${resolved.map(({ key }) => key).join(", ")}`);
  if (dependencies.changed.length > 0) {
    const shown = dependencies.changed.map((name) => `${name}@${wanted[name]}`).join(", ");
    context.out(`  dependencies: ${shown}`);
  }
  if (styles.length > 0) {
    context.out("Styles files copied (import them in your app):");
    for (const file of styles) context.out(`  ${file}`);
  }
  if (backup !== undefined) {
    context.out(`Backup: ${path.relative(cwd, backup).split(path.sep).join("/")}`);
    for (const { target } of lost) {
      const shown = path.relative(cwd, target).split(path.sep).join("/");
      context.out(`  replaced, your version is in the backup: ${shown}`);
    }
  }
  reportStale();
}
