import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { CliError } from "./errors";
import { toLf, writeCopy } from "./files";

interface GitResult {
  readonly status: number | null;
  readonly stdout: string;
}

function git(args: readonly string[], cwd: string): GitResult {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error !== undefined) {
    const missing = (result.error as NodeJS.ErrnoException).code === "ENOENT";
    throw new CliError(
      missing
        ? "git was not found: diff and update need git on the PATH"
        : `git failed: ${result.error.message}`,
    );
  }
  return { status: result.status, stdout: result.stdout };
}

export function withTempDir<T>(use: (dir: string) => T): T {
  const dir = mkdtempSync(path.join(tmpdir(), "standarui-"));
  try {
    return use(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function unifiedDiff(
  before: string,
  after: string,
  labels: { readonly before: string; readonly after: string },
  cwd: string,
): string {
  const { status, stdout } = git(
    ["diff", "--no-index", "--no-color", "--no-prefix", "--", before, after],
    cwd,
  );
  if (status === 0) return "";
  if (status !== 1) throw new CliError(`git diff failed for ${labels.after}`);
  return stdout
    .split("\n")
    .map((line) => {
      if (line.startsWith("diff --git ")) return `diff --git ${labels.before} ${labels.after}`;
      if (line.startsWith("--- ")) return `--- ${labels.before}`;
      if (line.startsWith("+++ ")) return `+++ ${labels.after}`;
      return line;
    })
    .join("\n")
    .trimEnd();
}

function mergeFile(args: readonly string[], cwd: string): number {
  const { status } = git(
    ["merge-file", "-L", "local", "-L", "base", "-L", "upstream", ...args],
    cwd,
  );
  if (status === null || status < 0 || status > 127) throw new CliError("git merge-file failed");
  return status;
}

function writeInputs(dir: string, texts: readonly string[]): string[] {
  return texts.map((text, index) => {
    const file = path.join(dir, String(index));
    writeFileSync(file, toLf(text));
    return file;
  });
}

export function mergesCleanly(local: string, base: string, target: string): boolean {
  return withTempDir(
    (dir) => mergeFile(["-p", ...writeInputs(dir, [local, base, target])], dir) === 0,
  );
}

export function mergeInPlace(localFile: string, baseFile: string, target: string): number {
  return withTempDir((dir) => {
    const local = readFileSync(localFile, "utf8");
    const files = writeInputs(dir, [local, readFileSync(baseFile, "utf8"), target]);
    const conflicts = mergeFile(files, dir);
    writeCopy(localFile, readFileSync(files[0] as string, "utf8"));
    return conflicts;
  });
}
