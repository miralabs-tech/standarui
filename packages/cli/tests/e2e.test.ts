import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Lockfile } from "../src/lockfile";
import { main } from "../src/main";

vi.setConfig({ testTimeout: 30_000 });

const repo = path.resolve(import.meta.dirname, "../../..");
const registry = path.join(repo, "registry");
const tsc = path.join(repo, "node_modules", "typescript", "bin", "tsc");

let app = "";
const logs: string[] = [];
const errors: string[] = [];

function run(args: readonly string[]): Promise<number> {
  return main(args, {
    cwd: app,
    env: {},
    out: (line) => logs.push(line),
    err: (line) => errors.push(line),
  });
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const read = (file: string): string => readFileSync(path.join(app, file), "utf8");

beforeAll(() => {
  app = mkdtempSync(path.join(tmpdir(), "standarui-e2e-"));
  writeFileSync(
    path.join(app, "package.json"),
    `${JSON.stringify({ name: "fixture", version: "0.0.0", private: true, type: "module" }, null, 2)}\n`,
  );
  writeFileSync(
    path.join(app, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "es2022",
        lib: ["es2023", "dom", "dom.iterable"],
        module: "preserve",
        moduleResolution: "bundler",
        jsx: "react-jsx",
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        types: [],
        paths: { "@/*": ["./src/*"] },
      },
      include: ["src"],
    }),
  );
  mkdirSync(path.join(app, "src"));
  writeFileSync(path.join(app, "src", "app.tsx"), "export const App = () => <main />;\n");
  symlinkSync(path.join(repo, "node_modules"), path.join(app, "node_modules"), "junction");
});

afterAll(() => {
  rmSync(app, { recursive: true, force: true });
});

describe("init then add against the committed registry", () => {
  it("initialises the app", async () => {
    expect(await run(["init", "--yes", "--no-install", "--registry", registry])).toBe(0);
    expect(errors).toEqual([]);
    const config = JSON.parse(read("standarui.json")) as Record<string, unknown>;
    expect(config.dirs).toEqual({
      core: "src/standarui/core",
      react: "src/standarui/react",
      styles: "src/standarui/styles",
    });
    expect(config.aliases).toEqual({ core: "@/standarui/core", react: "@/standarui/react" });
    expect(logs.join("\n")).not.toContain("does not resolve the aliases");
  });

  it("adds select and its dependencies", async () => {
    expect(await run(["add", "select", "--no-install", "--registry", registry])).toBe(0);
    expect(errors).toEqual([]);
  });

  it("writes the files, the bases and the lockfile", () => {
    const lock = JSON.parse(read("standarui.lock.json")) as Lockfile;
    expect(Object.keys(lock.items)).toEqual(["core-base", "nav", "react-base", "select"]);
    const select = lock.items.select;
    expect(select?.source).toBe("@standarui");
    for (const [key, hash] of Object.entries(select?.files ?? {})) {
      const [layer, ...rest] = key.split("/");
      const relative = rest.join("/");
      const written = read(`src/standarui/${layer}/${relative}`);
      expect(read(`.standarui/base/${layer}/${relative}`)).toBe(written);
      expect(hash).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(
      existsSync(path.join(app, "src/standarui/core/components/select/select.machine.ts")),
    ).toBe(true);
  });

  it("rewrites every workspace import", () => {
    const importOfWorkspace = /(?:from|import)\s*\(?\s*["']@standarui\//;
    const copied = walk(path.join(app, "src", "standarui")).filter((file) => /\.tsx?$/.test(file));
    expect(copied.length).toBeGreaterThan(0);
    for (const file of copied) {
      expect(importOfWorkspace.test(readFileSync(file, "utf8")), file).toBe(false);
    }
    expect(read("src/standarui/react/components/select/select.tsx")).toContain(
      "@/standarui/core/components/select",
    );
  });

  it("declares the dependencies", () => {
    const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string> };
    expect(Object.keys(pkg.dependencies)).toEqual(
      expect.arrayContaining(["@standarx/nav", "react", "react-dom"]),
    );
  });

  it("typechecks the copied sources", () => {
    const result = spawnSync(process.execPath, [tsc, "--noEmit", "-p", app], {
      encoding: "utf8",
    });
    expect(`${result.stdout}${result.stderr}`).toBe("");
    expect(result.status).toBe(0);
  });

  it("skips what is already installed", async () => {
    logs.length = 0;
    expect(await run(["add", "select", "--no-install", "--registry", registry])).toBe(0);
    expect(logs.join("\n")).toContain("Nothing to add");
  });

  it("replaces an installed dependency with --overwrite", async () => {
    const file = "src/standarui/core/a11y/visually-hidden.ts";
    const original = read(file);
    writeFileSync(path.join(app, file), "export const mine = 1;\n");
    expect(
      await run(["add", "select", "--overwrite", "--no-install", "--registry", registry]),
    ).toBe(0);
    expect(read(file)).toBe(original);
  });

  it("backs up what --overwrite would lose, and names it", async () => {
    const edited = "src/standarui/core/a11y/visually-hidden.ts";
    const unbased = "src/standarui/core/a11y/scroll-lock.ts";
    const backups = path.join(app, ".standarui/backup");
    rmSync(backups, { recursive: true, force: true });
    const lockBefore = read("standarui.lock.json");
    writeFileSync(path.join(app, edited), "export const mine = 1;\n");
    writeFileSync(path.join(app, unbased), "export const alsoMine = 1;\n");
    rmSync(path.join(app, ".standarui/base/core/a11y/scroll-lock.ts"));
    logs.length = 0;
    expect(
      await run(["add", "select", "--overwrite", "--no-install", "--registry", registry]),
    ).toBe(0);

    const folders = readdirSync(backups);
    expect(folders).toHaveLength(1);
    const backup = `.standarui/backup/${folders[0]}`;
    expect(walk(path.join(app, backup))).toHaveLength(4);
    expect(read(`${backup}/core/a11y/visually-hidden.ts`)).toBe("export const mine = 1;\n");
    expect(read(`${backup}/core/a11y/scroll-lock.ts`)).toBe("export const alsoMine = 1;\n");
    expect(read(`${backup}/standarui.lock.json`)).toBe(lockBefore);
    expect(read(`${backup}/.gitignore`)).toBe("*\n");
    const out = logs.join("\n");
    expect(out).toContain(`Backup: ${backup}`);
    expect(out).toContain(edited);
    expect(out).toContain(unbased);
  });

  it("makes no backup when --overwrite loses nothing", async () => {
    const file = "src/standarui/core/a11y/visually-hidden.ts";
    const backups = path.join(app, ".standarui/backup");
    rmSync(backups, { recursive: true, force: true });
    writeFileSync(path.join(app, file), read(file).replaceAll("\n", "\r\n"));
    logs.length = 0;
    expect(
      await run(["add", "select", "--overwrite", "--no-install", "--registry", registry]),
    ).toBe(0);
    expect(existsSync(backups)).toBe(false);
    expect(logs.join("\n")).not.toContain("Backup");
  });

  it("refuses to overwrite a file it did not write, with exit 1", async () => {
    const target = path.join(app, "src/standarui/core/components/button/button.machine.ts");
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, "export const mine = 1;\n");
    errors.length = 0;
    expect(await run(["add", "button", "--no-install", "--registry", registry])).toBe(1);
    expect(errors.join("\n")).toContain("components/button/button.machine.ts");
    expect(readFileSync(target, "utf8")).toBe("export const mine = 1;\n");
    expect(
      await run(["add", "button", "--overwrite", "--no-install", "--registry", registry]),
    ).toBe(0);
  });
});

describe("an effect", () => {
  const file = "src/standarui/core/effects/magnetic.ts";

  it("adds one file, rewrites nothing to the workspace and typechecks", async () => {
    expect(await run(["add", "magnetic", "--no-install", "--registry", registry])).toBe(0);
    expect(read(file)).toContain("createMagnetic");
    expect(read(file)).not.toContain("@standarui/");
    writeFileSync(
      path.join(app, "src", "effect.ts"),
      'import { magnetic } from "@/standarui/core/effects/magnetic";\nexport const ref = magnetic;\n',
    );
    const result = spawnSync(process.execPath, [tsc, "--noEmit", "-p", app], {
      encoding: "utf8",
    });
    expect(`${result.stdout}${result.stderr}`).toBe("");
  });

  it("is shown by diff and kept by update", async () => {
    writeFileSync(path.join(app, file), `${read(file)}export const mine = 1;\n`);
    logs.length = 0;
    expect(await run(["diff", "magnetic", "--registry", registry])).toBe(0);
    expect(logs.join("\n")).toContain("## magnetic");
    expect(await run(["update", "magnetic", "--no-install", "--registry", registry])).toBe(0);
    expect(read(file)).toContain("export const mine = 1;");
  });

  it("is not copied with core-base", () => {
    const lock = JSON.parse(read("standarui.lock.json")) as Lockfile;
    const base = Object.keys(lock.items["core-base"]?.files ?? {});
    expect(base.length).toBeGreaterThan(0);
    expect(base.filter((key) => key.includes("/effects/"))).toEqual([]);
    expect(walk(path.join(app, "src/standarui/core/effects"))).toHaveLength(1);
  });
});

describe("a site effect", () => {
  let effectApp = "";
  let previous = "";

  beforeAll(() => {
    previous = app;
    effectApp = mkdtempSync(path.join(tmpdir(), "standarui-e2e-site-"));
    writeFileSync(
      path.join(effectApp, "package.json"),
      `${JSON.stringify({ name: "site-fixture", version: "0.0.0", private: true }, null, 2)}\n`,
    );
    app = effectApp;
  });

  afterAll(() => {
    app = previous;
    rmSync(effectApp, { recursive: true, force: true });
  });

  it("adds its two sheets without core-base, and prints them", async () => {
    writeFileSync(
      path.join(app, "standarui.json"),
      JSON.stringify({
        dirs: {
          core: "src/standarui/core",
          react: "src/standarui/react",
          styles: "src/standarui/styles",
        },
        aliases: { core: "@/standarui/core", react: "@/standarui/react" },
      }),
    );
    logs.length = 0;
    expect(await run(["add", "scroll-reveal", "--no-install", "--registry", registry])).toBe(0);
    const lock = JSON.parse(read("standarui.lock.json")) as Lockfile;
    expect(Object.keys(lock.items)).toEqual(["scroll-reveal", "site-base"]);
    for (const name of ["base", "scroll-reveal"]) {
      const file = `src/standarui/styles/site/${name}.css`;
      expect(existsSync(path.join(app, file)), file).toBe(true);
      expect(logs.join("\n")).toContain(file);
    }
    expect(existsSync(path.join(app, "src/standarui/core"))).toBe(false);
  });

  it("copies the code of an effect that has some, with core-base", async () => {
    logs.length = 0;
    expect(await run(["add", "stacked-cards", "--no-install", "--registry", registry])).toBe(0);
    const lock = JSON.parse(read("standarui.lock.json")) as Lockfile;
    expect(Object.keys(lock.items)).toContain("core-base");
    for (const file of [
      "src/standarui/styles/site/stacked-cards.css",
      "src/standarui/core/site/stacked-cards.ts",
    ]) {
      expect(existsSync(path.join(app, file)), file).toBe(true);
    }
  });

  it("copies the React module of an effect that has one", async () => {
    logs.length = 0;
    expect(await run(["add", "split-text", "--no-install", "--registry", registry])).toBe(0);
    const lock = JSON.parse(read("standarui.lock.json")) as Lockfile;
    expect(Object.keys(lock.items)).toContain("react-base");
    for (const file of [
      "src/standarui/styles/site/split-text.css",
      "src/standarui/react/site/split-text.tsx",
    ]) {
      expect(existsSync(path.join(app, file)), file).toBe(true);
    }
  });
});

describe("usage", () => {
  it("exits 1 on an unknown command and 0 on --version", async () => {
    expect(await run(["nope"])).toBe(1);
    expect(await run(["--version"])).toBe(0);
    expect(await run(["add"])).toBe(1);
  });
});
