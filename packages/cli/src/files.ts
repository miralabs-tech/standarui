import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_REGISTRY, type StandaruiConfig } from "./config";
import { LOCK_FILE } from "./lockfile";
import { backupDirName } from "./plan";
import type { RegistryClient } from "./registry";
import type { RegistryItem, RegistrySpecifier } from "./registry-types";
import { rewriteImports } from "./rewrite";

export interface PlannedFile {
  readonly lockKey: string;
  readonly target: string;
  readonly base: string;
  readonly content: string;
  readonly sha256: string;
}

export const BASE_DIR: string = path.join(".standarui", "base");
export const MANIFEST_BASE: string = "manifest.json";
export const RENAMES_BASE: string = "renames.json";

export function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export function write(file: string, content: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

export function toLf(text: string): string {
  return text.replaceAll("\r\n", "\n");
}

export function writeCopy(file: string, content: string): void {
  const crlf = existsSync(file) && readFileSync(file, "utf8").includes("\r\n");
  write(file, crlf ? toLf(content).replaceAll("\n", "\r\n") : content);
}

export function backUp(
  cwd: string,
  files: readonly { readonly lockKey: string; readonly file: string }[],
): string {
  const root = path.join(cwd, ".standarui", "backup", backupDirName(new Date()));
  write(path.join(root, ".gitignore"), "*\n");
  for (const { lockKey, file } of files) {
    write(path.join(root, ...lockKey.split("/")), readFileSync(file, "utf8"));
  }
  const lockFile = path.join(cwd, LOCK_FILE);
  if (existsSync(lockFile)) write(path.join(root, LOCK_FILE), readFileSync(lockFile, "utf8"));
  return root;
}

export function createFilePlanner(
  cwd: string,
  config: StandaruiConfig,
  client: RegistryClient,
): (key: string, item: RegistryItem) => Promise<PlannedFile[]> {
  let specifiers: Readonly<Record<string, RegistrySpecifier>> | undefined;
  return async (key, item) => {
    const files: PlannedFile[] = [];
    for (const file of item.files) {
      const label = `${key}:${file.layer}/${file.path}`;
      let content = file.content;
      if (file.layer !== "styles" && content.includes("@standarui/")) {
        specifiers ??= (await client.loadIndex(DEFAULT_REGISTRY)).specifiers;
        content = rewriteImports(content, label, specifiers, config.aliases);
      }
      files.push({
        lockKey: `${file.layer}/${file.path}`,
        target: path.join(cwd, config.dirs[file.layer], file.path),
        base: path.join(cwd, BASE_DIR, file.layer, file.path),
        content,
        sha256: sha256(content),
      });
    }
    return files;
  };
}
