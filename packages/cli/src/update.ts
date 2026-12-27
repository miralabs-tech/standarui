import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { advanceManifest, compareApi, readBaseManifest, renderApiChanges } from "./api-changes";
import { DEFAULT_REGISTRY, type StandaruiConfig } from "./config";
import type { CliContext } from "./context";
import { planDependencies } from "./dependencies";
import {
  BASE_DIR,
  backUp,
  createFilePlanner,
  MANIFEST_BASE,
  type PlannedFile,
  RENAMES_BASE,
  toLf,
  write,
  writeCopy,
} from "./files";
import { mergeInPlace, mergesCleanly } from "./git";
import { LOCK_FILE, lockedFiles, readLockfile, serializeLockfile } from "./lockfile";
import { classifyFile, type FileStatus } from "./plan";
import { createRegistryClient } from "./registry";
import type { RegistryLayer } from "./registry-types";
import { isOlder, type ResolvedItem, resolveItems } from "./resolve";
import { loadTargets, lockedKeys, type TargetItem } from "./targets";
import { solutionReferences } from "./tsconfig-paths";

export interface UpdateOptions {
  readonly items: readonly string[];
  readonly write: boolean;
  readonly install: boolean;
  readonly typecheck: boolean;
  readonly registry: string | undefined;
  readonly version: string;
}

interface PlannedChange {
  readonly lockKey: string;
  readonly copy: string;
  readonly baseFile: string;
  readonly status: FileStatus;
  readonly base: string | undefined;
  readonly local: string | undefined;
  readonly target: string | undefined;
}

interface ItemPlan {
  readonly target: TargetItem;
  readonly isNew: boolean;
  readonly isDependency: boolean;
  readonly from: string | undefined;
  readonly changes: readonly PlannedChange[];
}

function readIfExists(file: string): string | undefined {
  return existsSync(file) ? toLf(readFileSync(file, "utf8")) : undefined;
}

function relative(cwd: string, file: string): string {
  return path.relative(cwd, file).split(path.sep).join("/");
}

function findTsc(dir: string): string | undefined {
  const tsc = path.join(dir, "node_modules", "typescript", "bin", "tsc");
  if (existsSync(tsc)) return tsc;
  const parent = path.dirname(dir);
  return parent === dir ? undefined : findTsc(parent);
}

function typecheck(context: CliContext): boolean {
  const tsc = findTsc(context.cwd);
  if (tsc === undefined) {
    context.out("Typecheck skipped: typescript is not installed in the app.");
    return true;
  }
  // Under `bunx --bun` this process is bunx itself, which would take tsc for a package to install.
  const runtime = process.execPath.replace(/bunx(\.exe)?$/i, "bun$1");
  const references = solutionReferences(context.cwd);
  const projects = references.length === 0 ? [[]] : references.map((project) => ["-p", project]);
  const failures = projects.flatMap((project) => {
    const result = spawnSync(runtime, [tsc, "--noEmit", ...project], {
      cwd: context.cwd,
      encoding: "utf8",
    });
    return result.status === 0 ? [] : [`${result.stdout}${result.stderr}`.trimEnd()];
  });
  if (failures.length === 0) {
    context.out("Typecheck passed.");
    return true;
  }
  context.out(`Typecheck failed:\n${failures.join("\n")}`);
  return false;
}

export async function runUpdate(
  context: CliContext,
  config: StandaruiConfig,
  options: UpdateOptions,
): Promise<number> {
  const { cwd } = context;
  const lock = readLockfile(cwd);
  const client = createRegistryClient(context, config, options.version, options.registry);
  const targets = await loadTargets(cwd, config, client, lockedKeys(lock, options.items));

  const closure = await resolveItems(
    targets.map(({ key }) => key),
    {
      defaultRegistry: DEFAULT_REGISTRY,
      load: (ref) => client.loadItem(ref.registry, ref.name),
    },
  );
  const named = new Set(targets.map(({ key }) => key));
  const stale = closure.filter(({ key, item }) => {
    const installed = lock.items[key];
    return installed !== undefined && !named.has(key) && isOlder(installed.version, item.version);
  });
  const created = closure.filter(({ key }) => lock.items[key] === undefined);
  const planFiles = createFilePlanner(cwd, config, client);
  const plan = async ({ key, ref, item }: ResolvedItem): Promise<TargetItem> => ({
    key,
    ref,
    item,
    files: await planFiles(key, item),
  });
  const dependencyTargets: TargetItem[] = [];
  for (const entry of stale) dependencyTargets.push(await plan(entry));
  const added: TargetItem[] = [];
  for (const entry of created) added.push(await plan(entry));

  const plans: ItemPlan[] = [];
  const owned = lockedFiles(lock);
  const planned = [...targets, ...dependencyTargets, ...added];
  const held = new Set(planned.flatMap(({ files }) => files.map(({ lockKey }) => lockKey)));
  for (const [key, { files }] of Object.entries(lock.items)) {
    if (planned.some((target) => target.key === key)) continue;
    for (const lockKey of Object.keys(files)) held.add(lockKey);
  }
  for (const target of planned) {
    const locked = lock.items[target.key]?.files ?? {};
    const byKey = new Map<string, PlannedFile>(target.files.map((file) => [file.lockKey, file]));
    const changes: PlannedChange[] = [];
    for (const lockKey of [...new Set([...Object.keys(locked), ...byKey.keys()])].sort()) {
      const file = byKey.get(lockKey);
      if (file === undefined && held.has(lockKey)) continue;
      const [layer, ...rest] = lockKey.split("/");
      const copy = file?.target ?? path.join(cwd, config.dirs[layer as RegistryLayer], ...rest);
      const baseFile = file?.base ?? path.join(cwd, BASE_DIR, ...lockKey.split("/"));
      const state = {
        base: owned.has(lockKey) ? readIfExists(baseFile) : undefined,
        local: readIfExists(copy),
        target: file === undefined ? undefined : toLf(file.content),
      };
      changes.push({
        lockKey,
        copy,
        baseFile,
        status: classifyFile(state, mergesCleanly),
        ...state,
      });
    }
    plans.push({
      target,
      isNew: lock.items[target.key] === undefined,
      isDependency: dependencyTargets.includes(target),
      from: lock.items[target.key]?.version,
      changes,
    });
  }

  const baseManifestFile = path.join(cwd, BASE_DIR, MANIFEST_BASE);
  const baseRenamesFile = path.join(cwd, BASE_DIR, RENAMES_BASE);
  const targetApi = plans.some(({ target }) => target.ref.registry === DEFAULT_REGISTRY)
    ? await client.loadApi(DEFAULT_REGISTRY)
    : undefined;
  const baseManifest = readBaseManifest(cwd);
  const breaking =
    targetApi === undefined || baseManifest === undefined
      ? undefined
      : compareApi(
          baseManifest,
          targetApi,
          new Set([...Object.keys(lock.items), ...added.map(({ key }) => key)]),
        );

  const wanted: Record<string, string> = {};
  for (const { target } of plans) Object.assign(wanted, target.item.dependencies ?? {});
  const dependencies = planDependencies(context, wanted);

  const counts = new Map<FileStatus, number>();
  for (const plan of plans) {
    const { key, item } = plan.target;
    const mark = plan.isDependency ? " (dependency)" : "";
    context.out(
      `## ${plan.isNew ? `${key} (new, ${item.version})` : `${key} ${plan.from} -> ${item.version}${mark}`}`,
    );
    for (const change of plan.changes) {
      counts.set(change.status, (counts.get(change.status) ?? 0) + 1);
      context.out(`  ${change.status.padEnd(10)} ${relative(cwd, change.copy)}`);
    }
  }
  const summary = [...counts].map(([status, count]) => `${count} ${status}`).join(", ");
  context.out(`Plan: ${summary || "nothing to do"}`);
  if (breaking === undefined) {
    context.out("API changes: not compared (no base manifest).");
  } else {
    context.out(renderApiChanges(breaking) ?? "API changes for the installed components: none.");
  }
  if (dependencies.changed.length > 0) {
    const shown = dependencies.changed.map((name) => `${name}@${wanted[name]}`).join(", ");
    context.out(`New dependencies: ${shown}`);
  }

  if (!options.write) {
    context.out("Nothing written. Run again with --write to apply the plan.");
    return 0;
  }

  const changes = plans.flatMap((plan) => plan.changes);
  const modified = changes.filter(
    ({ status, local, base }) =>
      local !== undefined &&
      (status === "update" ||
        status === "added" ||
        status === "merge" ||
        (status === "conflict" && base !== undefined) ||
        (status === "removed" && local === base)),
  );
  const backupRoot = backUp(
    cwd,
    modified.map(({ lockKey, copy }) => ({ lockKey, file: copy })),
  );

  let conflicts = 0;
  const kept: string[] = [];
  for (const change of changes) {
    const shown = relative(cwd, change.copy);
    const { status, base, local, target } = change;
    if (target !== undefined && (status === "update" || status === "added")) {
      writeCopy(change.copy, target);
    } else if (target !== undefined && (status === "merge" || status === "conflict")) {
      if (base === undefined || local === undefined) {
        conflicts += 1;
        kept.push(shown);
      } else if (mergeInPlace(change.copy, change.baseFile, target) > 0) {
        conflicts += 1;
        context.out(`  conflict markers written in ${shown}`);
      }
    } else if (status === "removed" && local !== undefined) {
      if (local === base) rmSync(change.copy);
      else kept.push(shown);
    }
  }

  for (const plan of plans) {
    const { target } = plan;
    const files: Record<string, string> = {};
    for (const file of target.files) {
      files[file.lockKey] = file.sha256;
      write(file.base, file.content);
    }
    for (const change of plan.changes) {
      if (change.target === undefined) rmSync(change.baseFile, { force: true });
    }
    lock.items[target.key] = {
      source: target.ref.registry,
      version: target.item.version,
      files,
    };
  }
  if (targetApi !== undefined) {
    const updated = new Set(plans.map(({ target }) => target.key));
    write(
      baseManifestFile,
      baseManifest === undefined
        ? targetApi.manifest
        : advanceManifest(baseManifest, targetApi, Object.keys(lock.items), updated),
    );
    write(baseRenamesFile, targetApi.renames);
  }
  write(path.join(cwd, LOCK_FILE), serializeLockfile(lock));
  dependencies.apply(options.install);

  context.out(`Backup: ${relative(cwd, backupRoot)}`);
  for (const file of kept) context.out(`  kept, needs your attention: ${file}`);
  let failed = conflicts > 0;
  if (conflicts > 0) context.out(`${conflicts} file(s) still have conflicts to resolve.`);
  if (options.typecheck) {
    if (!typecheck(context)) failed = true;
  } else {
    context.out("Typecheck skipped (--no-typecheck).");
  }
  return failed ? 1 : 0;
}
