import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSync } from "oxc-parser";
import type {
  CodeLayer,
  RegistryFile,
  RegistryIndex,
  RegistryItem,
  RegistryLayer,
  RegistrySpecifier,
} from "../packages/cli/src/registry-types";

const LAYERS: readonly CodeLayer[] = ["core", "react"];
const NAV_FILES: Readonly<Record<CodeLayer, string>> = { core: "nav.ts", react: "nav.tsx" };
const API_FILES: readonly string[] = ["manifest.json", "renames.json"];

export interface SourceFile {
  readonly key: string;
  readonly layer: RegistryLayer;
  readonly path: string;
  readonly content: string;
}

interface CodeSource extends SourceFile {
  readonly layer: CodeLayer;
}

export interface CollectedRegistry {
  readonly items: readonly RegistryItem[];
  readonly index: RegistryIndex;
  readonly sources: readonly SourceFile[];
  readonly movedIntoComponents: ReadonlyMap<string, string>;
  readonly baseImportsOfComponents: readonly string[];
  readonly importsOfEffects: readonly string[];
}

function toLf(text: string): string {
  return text.replace(/\r\n/g, "\n");
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function readPackage(root: string, layer: CodeLayer): Record<string, unknown> {
  return JSON.parse(
    readFileSync(path.join(root, "packages", layer, "package.json"), "utf8"),
  ) as Record<string, unknown>;
}

function readSources(root: string, layer: CodeLayer): SourceFile[] {
  const srcDir = path.join(root, "packages", layer, "src");
  const found: SourceFile[] = [];
  for (const entry of readdirSync(srcDir, { recursive: true, encoding: "utf8" })) {
    if (!statSync(path.join(srcDir, entry)).isFile()) continue;
    const rel = entry.split(path.sep).join("/");
    const owner: RegistryLayer = /^site\/[^/]+\.css$/.test(rel) ? "styles" : layer;
    found.push({
      key: `${owner}:${rel}`,
      layer: owner,
      path: rel,
      content: toLf(readFileSync(path.join(srcDir, entry), "utf8")),
    });
  }
  return found.sort((a, b) => compare(a.key, b.key));
}

function isCode(file: SourceFile): file is CodeSource {
  return file.layer !== "styles";
}

function requestsOf(file: SourceFile): string[] {
  const parsed = parseSync(file.path, file.content);
  const requests: string[] = [];
  for (const entry of parsed.module.staticImports) requests.push(entry.moduleRequest.value);
  for (const statement of parsed.module.staticExports) {
    for (const entry of statement.entries) {
      if (entry.moduleRequest !== null) requests.push(entry.moduleRequest.value);
    }
  }
  for (const entry of parsed.module.dynamicImports) {
    const raw = file.content.slice(entry.moduleRequest.start, entry.moduleRequest.end).trim();
    const literal = /^(["'`])(.*)\1$/.exec(raw);
    if (literal?.[2] !== undefined) requests.push(literal[2]);
  }
  return requests;
}

function expandPattern(layer: CodeLayer, stem: string, sourceKeys: ReadonlySet<string>): string[] {
  const [prefix, suffix] = stem.split("*") as [string, string];
  const found = [...sourceKeys]
    .filter(
      (key) =>
        key.startsWith(`${layer}:${prefix}`) &&
        (key.endsWith(`${suffix}.ts`) || key.endsWith(`${suffix}.tsx`)),
    )
    .map((key) => key.slice(layer.length + 1));
  if (found.length === 0) throw new Error(`export ${stem} of packages/${layer} has no source`);
  return found;
}

function readExports(
  root: string,
  sourceKeys: ReadonlySet<string>,
): Map<string, RegistrySpecifier> {
  const specifiers = new Map<string, RegistrySpecifier>();
  for (const layer of LAYERS) {
    const exportsField = readPackage(root, layer).exports as Record<string, unknown>;
    for (const [subpath, target] of Object.entries(exportsField)) {
      if (typeof target !== "string" || !target.startsWith("./dist/") || !target.endsWith(".js")) {
        continue;
      }
      const stem = target.slice("./dist/".length, -".js".length);
      if (subpath.includes("*")) {
        for (const rel of expandPattern(layer, stem, sourceKeys)) {
          const name = path.posix.basename(rel).replace(/\.tsx?$/, "");
          const specifier = `@standarui/${layer}/${subpath.slice(2).replace("*", name)}`;
          specifiers.set(specifier, { layer, path: rel });
        }
        continue;
      }
      const rel = [`${stem}.ts`, `${stem}.tsx`].find((candidate) =>
        sourceKeys.has(`${layer}:${candidate}`),
      );
      if (rel === undefined)
        throw new Error(`export ${subpath} of packages/${layer} has no source`);
      const specifier =
        subpath === "." ? `@standarui/${layer}` : `@standarui/${layer}/${subpath.slice(2)}`;
      specifiers.set(specifier, { layer, path: rel });
    }
  }
  return specifiers;
}

function resolveRequest(
  from: CodeSource,
  request: string,
  sourceKeys: ReadonlySet<string>,
  specifiers: ReadonlyMap<string, RegistrySpecifier>,
): string | null {
  if (request.startsWith(".")) {
    const base = path.posix
      .join(path.posix.dirname(from.path), request)
      .replace(/\.(?:js|jsx)$/, "");
    const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`];
    const hit = candidates.find((candidate) => sourceKeys.has(`${from.layer}:${candidate}`));
    if (hit === undefined) throw new Error(`${from.key} imports ${request}, which does not exist`);
    return `${from.layer}:${hit}`;
  }
  if (request.startsWith("@standarui/")) {
    const target = specifiers.get(request);
    if (target === undefined)
      throw new Error(`${from.key} imports ${request}, which is not exported`);
    return `${target.layer}:${target.path}`;
  }
  return null;
}

function componentOf(relPath: string): string | null {
  const match = /^components\/([^/]+)\//.exec(relPath);
  return match?.[1] ?? null;
}

function effectOf(relPath: string): string | null {
  const match = /^effects\/([^/]+)\.ts$/.exec(relPath);
  return match?.[1] ?? null;
}

function siteOf(relPath: string): string | null {
  const match = /^site\/([^/]+)\.tsx?$/.exec(relPath);
  return match?.[1] ?? null;
}

function sheetName(file: SourceFile): string {
  return path.posix.basename(file.path, ".css");
}

function sheetItemName(name: string): string {
  return name === "base" ? "site-base" : name;
}

function sheetDependencies(file: SourceFile, sourceKeys: ReadonlySet<string>): string[] {
  const names = new Set<string>();
  for (const match of file.content.matchAll(/^\s*@import\s+"(\.\/[^"]+\.css)"\s*;/gm)) {
    const request = match[1] as string;
    const target = path.posix.join(path.posix.dirname(file.path), request);
    if (!sourceKeys.has(`styles:${target}`)) {
      throw new Error(`${file.key} imports ${request}, which does not exist`);
    }
    names.add(sheetItemName(path.posix.basename(target, ".css")));
  }
  return [...names].sort(compare);
}

function item(
  version: string,
  name: string,
  type: RegistryItem["type"],
  files: readonly SourceFile[],
  registryDependencies: readonly string[],
  dependencies: Readonly<Record<string, string>>,
): RegistryItem {
  const entries: RegistryFile[] = files
    .map((file) => ({
      layer: file.layer,
      path: file.path,
      sha256: sha256(file.content),
      content: file.content,
    }))
    .sort((a, b) => compare(a.layer, b.layer) || compare(a.path, b.path));
  return {
    $schema: "../schema.json",
    name,
    type,
    version,
    ...(Object.keys(dependencies).length > 0 ? { dependencies } : {}),
    registryDependencies,
    files: entries,
  };
}

function peerRanges(
  root: string,
  layer: CodeLayer,
  names: readonly string[],
): Record<string, string> {
  const peers = readPackage(root, layer).peerDependencies as Record<string, string>;
  const picked: Record<string, string> = {};
  for (const name of names) {
    const range = peers[name];
    if (range === undefined) throw new Error(`packages/${layer} has no peer dependency ${name}`);
    picked[name] = range;
  }
  return picked;
}

export function collectRegistry(root: string): CollectedRegistry {
  const sources = LAYERS.flatMap((layer) => readSources(root, layer));
  const sourceKeys = new Set(sources.map((file) => file.key));
  const specifiers = readExports(root, sourceKeys);
  const code = sources.filter(isCode);
  const sheets = sources.filter((file) => !isCode(file));

  const imports = new Map<string, Set<string>>();
  const importers = new Map<string, Set<string>>();
  for (const file of code) {
    const targets = new Set<string>();
    for (const request of requestsOf(file)) {
      const target = resolveRequest(file, request, sourceKeys, specifiers);
      if (target !== null && target !== file.key) targets.add(target);
    }
    imports.set(file.key, targets);
    for (const target of targets) {
      const set = importers.get(target) ?? new Set<string>();
      set.add(file.key);
      importers.set(target, set);
    }
  }

  const version = readPackage(root, "core").version as string;
  const navDependency = peerRanges(root, "core", ["@standarx/nav"]);
  const reactDependencies = peerRanges(root, "react", ["react", "react-dom"]);
  const isNav = (file: CodeSource): boolean => file.path === NAV_FILES[file.layer];

  const pathOf = (key: string): string => key.slice(key.indexOf(":") + 1);
  const isBase = (file: CodeSource): boolean =>
    !isNav(file) &&
    !file.path.startsWith("components/") &&
    effectOf(file.path) === null &&
    siteOf(file.path) === null;

  const movedIntoComponents = new Map<string, string>();
  for (const file of code.filter(isBase)) {
    const components = new Set<string>();
    for (const target of imports.get(file.key) ?? []) {
      const component = componentOf(pathOf(target));
      if (component !== null) components.add(component);
    }
    if (components.size === 0) continue;
    const from = [...(importers.get(file.key) ?? [])];
    if (from.length === 0 || from.some((key) => componentOf(pathOf(key)) === null)) {
      throw new Error(
        `${file.key} imports a component but is also used outside components, so it cannot move into one`,
      );
    }
    if (components.size > 1) {
      throw new Error(
        `${file.key} imports several components (${[...components].sort(compare).join(", ")}), so it has no single item to move into`,
      );
    }
    movedIntoComponents.set(file.key, [...components][0] as string);
  }
  const ownerOf = (key: string): string | null =>
    movedIntoComponents.get(key) ?? componentOf(pathOf(key));
  const isBaseItemFile = (file: CodeSource): boolean =>
    isBase(file) && !movedIntoComponents.has(file.key);

  const baseImportsOfComponents: string[] = [];
  for (const file of code.filter((entry) => isNav(entry) || isBaseItemFile(entry))) {
    for (const target of imports.get(file.key) ?? []) {
      if (ownerOf(target) !== null) {
        baseImportsOfComponents.push(`${file.key} -> ${target}`);
      }
    }
  }

  const importsOfEffects: string[] = [];
  for (const file of code.filter(
    (entry) => effectOf(entry.path) === null && siteOf(entry.path) === null,
  )) {
    for (const target of imports.get(file.key) ?? []) {
      if (effectOf(pathOf(target)) !== null || siteOf(pathOf(target)) !== null) {
        importsOfEffects.push(`${file.key} -> ${target}`);
      }
    }
  }

  const componentNames = new Set<string>();
  for (const file of code) {
    const name = componentOf(file.path);
    if (name !== null) componentNames.add(name);
  }

  const items: RegistryItem[] = [
    item(version, "nav", "registry:nav", code.filter(isNav), [], navDependency),
    item(
      version,
      "core-base",
      "registry:base",
      code.filter((file) => file.layer === "core" && isBaseItemFile(file)),
      ["nav"],
      {},
    ),
    item(
      version,
      "react-base",
      "registry:base",
      code.filter((file) => file.layer === "react" && isBaseItemFile(file)),
      ["core-base", "nav"],
      reactDependencies,
    ),
  ];

  for (const name of [...componentNames].sort(compare)) {
    const own = code.filter((file) => ownerOf(file.key) === name);
    const others = new Set<string>();
    for (const file of own) {
      for (const target of imports.get(file.key) ?? []) {
        const other = ownerOf(target);
        if (other !== null && other !== name) others.add(other);
      }
    }
    items.push(
      item(
        version,
        name,
        "registry:component",
        own,
        ["core-base", "react-base", ...[...others].sort(compare)],
        {},
      ),
    );
  }

  for (const file of code) {
    const name = effectOf(file.path);
    if (name === null) continue;
    const others = new Set<string>();
    for (const target of imports.get(file.key) ?? []) {
      const other = effectOf(pathOf(target)) ?? ownerOf(target);
      if (other !== null) others.add(other);
    }
    items.push(
      item(
        version,
        name,
        "registry:effect",
        [file],
        ["core-base", ...[...others].sort(compare)],
        {},
      ),
    );
  }

  const modules = new Map<string, CodeSource[]>();
  for (const file of code) {
    const name = siteOf(file.path);
    if (name === null) continue;
    if (!sourceKeys.has(`styles:site/${name}.css`)) {
      throw new Error(`${file.key} has no sheet site/${name}.css`);
    }
    modules.set(name, [...(modules.get(name) ?? []), file]);
  }

  for (const file of sheets) {
    const name = sheetName(file);
    const own = modules.get(name) ?? [];
    const needs = new Set(sheetDependencies(file, sourceKeys));
    for (const target of own.flatMap((module) => [...(imports.get(module.key) ?? [])])) {
      const other = effectOf(pathOf(target)) ?? ownerOf(target);
      if (other !== null) needs.add(other);
    }
    const bases =
      own.length === 0
        ? []
        : own.some((module) => module.layer === "react")
          ? ["core-base", "react-base"]
          : ["core-base"];
    items.push(
      item(
        version,
        sheetItemName(name),
        name === "base" ? "registry:base" : "registry:site",
        [...own, file],
        [...bases, ...[...needs].sort(compare)],
        {},
      ),
    );
  }

  const sortedSpecifiers: Record<string, RegistrySpecifier> = {};
  for (const key of [...specifiers.keys()].sort(compare)) {
    sortedSpecifiers[key] = specifiers.get(key) as RegistrySpecifier;
  }

  const index: RegistryIndex = {
    $schema: "./schema.json",
    name: "standarui",
    version,
    manifest: "manifest.json",
    renames: "renames.json",
    specifiers: sortedSpecifiers,
    items: [...items]
      .sort((a, b) => compare(a.name, b.name))
      .map((entry) => ({
        name: entry.name,
        type: entry.type,
        registryDependencies: entry.registryDependencies,
        files: entry.files.length,
      })),
  };

  return {
    items,
    index,
    sources,
    movedIntoComponents,
    baseImportsOfComponents,
    importsOfEffects,
  };
}

export function buildRegistry(root: string): Map<string, string> {
  const { items, index, baseImportsOfComponents, importsOfEffects } = collectRegistry(root);
  if (baseImportsOfComponents.length > 0) {
    throw new Error(`a base file imports a component: ${baseImportsOfComponents.join(", ")}`);
  }
  if (importsOfEffects.length > 0) {
    throw new Error(`an effect is imported by the library: ${importsOfEffects.join(", ")}`);
  }
  const output = new Map<string, string>();
  output.set("registry/index.json", json(index));
  for (const name of API_FILES) {
    output.set(
      `registry/${name}`,
      toLf(readFileSync(path.join(root, "packages", "react", "api", name), "utf8")),
    );
  }
  for (const entry of items) output.set(`registry/items/${entry.name}.json`, json(entry));
  return output;
}

export function readCommittedRegistry(root: string): Map<string, string> {
  const committed = new Map<string, string>();
  const indexFile = path.join(root, "registry", "index.json");
  if (existsSync(indexFile))
    committed.set("registry/index.json", toLf(readFileSync(indexFile, "utf8")));
  for (const name of API_FILES) {
    const file = path.join(root, "registry", name);
    if (existsSync(file)) committed.set(`registry/${name}`, toLf(readFileSync(file, "utf8")));
  }
  const itemsDir = path.join(root, "registry", "items");
  if (existsSync(itemsDir)) {
    for (const name of readdirSync(itemsDir).filter((file) => file.endsWith(".json"))) {
      committed.set(
        `registry/items/${name}`,
        toLf(readFileSync(path.join(itemsDir, name), "utf8")),
      );
    }
  }
  return committed;
}

export function outdatedRegistryMessage(
  committed: ReadonlyMap<string, string>,
  generated: ReadonlyMap<string, string>,
): string | null {
  const differing = [...new Set([...committed.keys(), ...generated.keys()])]
    .filter((file) => committed.get(file) !== generated.get(file))
    .sort(compare);
  if (differing.length === 0) return null;
  const shown = differing.slice(0, 5).join(", ");
  const more = differing.length > 5 ? ` and ${differing.length - 5} more` : "";
  return `registry/ differs from what \`bun run registry:build\` generates from the source (${shown}${more}): run \`bun run registry:build\` and commit the result`;
}

function writeRegistry(root: string): void {
  const output = buildRegistry(root);
  const itemsDir = path.join(root, "registry", "items");
  mkdirSync(itemsDir, { recursive: true });
  for (const name of readdirSync(itemsDir)) {
    if (name.endsWith(".json") && !output.has(`registry/items/${name}`)) {
      rmSync(path.join(itemsDir, name));
    }
  }
  for (const [rel, content] of output) writeFileSync(path.join(root, rel), content);
  console.log(`registry: wrote ${output.size} file(s)`);
}

if (
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  writeRegistry(path.resolve(import.meta.dirname, ".."));
}
