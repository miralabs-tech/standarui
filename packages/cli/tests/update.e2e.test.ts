import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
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
const ANATOMY = "core/components/select/select.anatomy.ts";
const ORIGINAL = "No `root`, the same divergence as";
const UPSTREAM = "Without a `root`, the same divergence as";
const LOCAL = "Lacking a `root`, the same divergence as";
const VISUALLY_HIDDEN = "core/a11y/visually-hidden.ts";
const CORE_ORIGINAL = "The clip-rect recipe";
const CORE_UPSTREAM = "The clipped-rect recipe";
const BASE = (
  JSON.parse(readFileSync(path.join(registry, "items", "select.json"), "utf8")) as {
    version: string;
  }
).version;
const NEXT = BASE.replace(/\d+$/, (patch) => String(Number(patch) + 1));

let workdir = "";
let registryV2 = "";
const apps: Record<"clean" | "conflict" | "stale" | "newer", string> = {
  clean: "",
  conflict: "",
  stale: "",
  newer: "",
};

interface Run {
  readonly code: number;
  readonly out: string;
  readonly err: string;
}

async function run(app: string, args: readonly string[]): Promise<Run> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await main(args, {
    cwd: app,
    env: {},
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  });
  return { code, out: out.join("\n"), err: err.join("\n") };
}

function snapshot(dir: string): Record<string, string> {
  const files: Record<string, string> = {};
  const visit = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name === "node_modules") continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) visit(full);
      else files[path.relative(dir, full)] = readFileSync(full, "utf8");
    }
  };
  visit(dir);
  return files;
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function bumpItem(target: string, name: string, key: string, from: string, to: string): void {
  const itemFile = path.join(target, "items", `${name}.json`);
  const item = JSON.parse(readFileSync(itemFile, "utf8")) as {
    version: string;
    files: { layer: string; path: string; sha256: string; content: string }[];
  };
  item.version = NEXT;
  const file = item.files.find((entry) => `${entry.layer}/${entry.path}` === key);
  if (file === undefined) throw new Error(`${key} is not in the ${name} item`);
  file.content = file.content.replace(from, to);
  file.sha256 = sha256(file.content);
  writeFileSync(itemFile, json(item));
}

function buildRegistryV2(target: string): void {
  cpSync(registry, target, { recursive: true });
  bumpItem(target, "select", ANATOMY, ORIGINAL, UPSTREAM);
  bumpItem(target, "core-base", VISUALLY_HIDDEN, CORE_ORIGINAL, CORE_UPSTREAM);

  const manifestFile = path.join(target, "manifest.json");
  const manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as {
    version: string;
    components: Record<string, { props: Record<string, string[]> }>;
    effects: Record<string, { attributes?: string[] }>;
  };
  manifest.version = NEXT;
  const tables = manifest.components.select?.props;
  const props = tables?.SelectComposedProps;
  if (tables === undefined || props === undefined) {
    throw new Error("SelectComposedProps is not in the manifest");
  }
  tables.SelectComposedProps = props.map((name) =>
    name === "cancelLabel?" ? "dismissLabel?" : name,
  );
  const shake = manifest.effects.shake;
  if (shake === undefined) throw new Error("shake is not in the manifest");
  shake.attributes = [];
  writeFileSync(manifestFile, json(manifest));
  writeFileSync(
    path.join(target, "renames.json"),
    json({
      schema: 1,
      renames: [
        {
          since: NEXT,
          kind: "prop",
          component: "select",
          table: "SelectComposedProps",
          from: "cancelLabel?",
          to: "dismissLabel?",
        },
      ],
    }),
  );
}

async function createApp(name: string, source = registry): Promise<string> {
  const app = path.join(workdir, name);
  mkdirSync(path.join(app, "src"), { recursive: true });
  writeFileSync(
    path.join(app, "package.json"),
    json({ name: "fixture", version: "0.0.0", private: true, type: "module" }),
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
  writeFileSync(path.join(app, "src", "app.tsx"), "export const App = () => <main />;\n");
  symlinkSync(path.join(repo, "node_modules"), path.join(app, "node_modules"), "junction");
  const init = await run(app, ["init", "--yes", "--no-install", "--registry", source]);
  const add = await run(app, ["add", "select", "--no-install", "--registry", source]);
  expect([init.code, add.code]).toEqual([0, 0]);
  return app;
}

const anatomyOf = (app: string): string => path.join(app, "src/standarui", ANATOMY);

beforeAll(async () => {
  workdir = mkdtempSync(path.join(tmpdir(), "standarui-update-"));
  registryV2 = path.join(workdir, "registry-v2");
  buildRegistryV2(registryV2);
  apps.clean = await createApp("clean");
  apps.conflict = await createApp("conflict");
  apps.stale = await createApp("stale");
  apps.newer = await createApp("newer", registryV2);
  writeFileSync(
    anatomyOf(apps.clean),
    `${readFileSync(anatomyOf(apps.clean), "utf8")}export const localTweak = 1;\n`,
  );
  writeFileSync(
    anatomyOf(apps.conflict),
    readFileSync(anatomyOf(apps.conflict), "utf8").replace(ORIGINAL, LOCAL),
  );
}, 120_000);

afterAll(() => {
  rmSync(workdir, { recursive: true, force: true });
});

describe("the base of the manifest", () => {
  it("is copied from the registry by init and add", () => {
    for (const name of ["manifest.json", "renames.json"]) {
      expect(readFileSync(path.join(apps.clean, ".standarui/base", name), "utf8")).toBe(
        readFileSync(path.join(registry, name), "utf8"),
      );
    }
  });
});

describe("diff", () => {
  it("shows the local and the upstream differences and exits 0", async () => {
    const result = await run(apps.clean, ["diff", "select", "--registry", registryV2]);
    expect(result.err).toBe("");
    expect(result.code).toBe(0);
    expect(result.out).toContain("local changes");
    expect(result.out).toContain("+export const localTweak = 1;");
    expect(result.out).toContain("upstream changes");
    expect(result.out).toContain(`+ * ${UPSTREAM}`);
    expect(result.out).toContain("--- .standarui/base/core/components/select/select.anatomy.ts");
    expect(result.out).toContain("+++ src/standarui/core/components/select/select.anatomy.ts");
    expect(result.out).toContain("API changes for the installed components:\n**Rupture**");
    expect(result.out).toContain("`cancelLabel` → `dismissLabel`");
    expect(result.out.indexOf("API changes")).toBeGreaterThan(
      result.out.indexOf("upstream changes"),
    );
  });

  it("reports the API changes of the named items, effects included, and writes nothing", async () => {
    const app = await createApp("effects");
    const add = await run(app, ["add", "shake", "--no-install", "--registry", registry]);
    expect(add.code).toBe(0);
    const before = snapshot(app);

    const named = await run(app, ["diff", "shake", "--registry", registryV2]);
    expect(named.err).toBe("");
    expect(named.code).toBe(0);
    expect(named.out).toContain("## shake\n\n- attribut retiré : `data-shake`");
    expect(named.out).not.toContain("select");
    expect(named.out).not.toContain("No differences.");

    const all = await run(app, ["diff", "--registry", registryV2]);
    expect(all.out).toContain("## select");
    expect(all.out).toContain("## shake");

    const same = await run(app, ["diff", "--registry", registry]);
    expect(same.out).toBe("No differences.");
    expect(snapshot(app)).toEqual(before);

    const silent = path.join(workdir, "registry-without-manifest");
    cpSync(registryV2, silent, { recursive: true });
    const index = JSON.parse(readFileSync(path.join(silent, "index.json"), "utf8")) as {
      manifest?: string;
    };
    delete index.manifest;
    writeFileSync(path.join(silent, "index.json"), json(index));
    const unpublished = await run(app, ["diff", "shake", "--registry", silent]);
    expect(unpublished.err).toBe("");
    expect(unpublished.out).toBe("No differences.");

    rmSync(path.join(app, ".standarui/base/manifest.json"));
    const unsaved = await run(app, ["diff", "shake", "--registry", registryV2]);
    expect(unsaved.err).toBe("");
    expect(unsaved.out).toBe("No differences.");
  });
});

describe("update without --write", () => {
  it("prints the plan and writes nothing", async () => {
    const before = snapshot(apps.clean);
    const result = await run(apps.clean, ["update", "select", "--registry", registryV2]);
    expect(result.err).toBe("");
    expect(result.code).toBe(0);
    expect(snapshot(apps.clean)).toEqual(before);
    expect(result.out).toContain(`select ${BASE} -> ${NEXT}`);
    expect(result.out).toContain(`## core-base ${BASE} -> ${NEXT} (dependency)`);
    expect(result.out).not.toContain("## react-base");
    expect(result.out).toMatch(
      /merge\s+src\/standarui\/core\/components\/select\/select\.anatomy\.ts/,
    );
    expect(result.out).toMatch(
      /unchanged\s+src\/standarui\/core\/components\/select\/select\.dom\.ts/,
    );
    expect(result.out).toContain("API changes for the installed components");
    expect(result.out).toContain("**Rupture**");
    expect(result.out).toContain("`cancelLabel` → `dismissLabel`");
    expect(result.out).toContain("Nothing written");
  });

  it("plans a conflict on the same line", async () => {
    const result = await run(apps.conflict, ["update", "select", "--registry", registryV2]);
    expect(result.code).toBe(0);
    expect(result.out).toMatch(
      /conflict\s+src\/standarui\/core\/components\/select\/select\.anatomy\.ts/,
    );
  });
});

describe("update --write", () => {
  it("merges a clean edit, backs up, refreshes the bases and the lockfile, and typechecks", async () => {
    const localBefore = readFileSync(anatomyOf(apps.clean), "utf8");
    const result = await run(apps.clean, [
      "update",
      "select",
      "--write",
      "--no-install",
      "--registry",
      registryV2,
    ]);
    expect(result.err).toBe("");
    expect(result.out).toContain("Typecheck passed.");
    expect(result.code).toBe(0);

    const merged = readFileSync(anatomyOf(apps.clean), "utf8");
    expect(merged).toContain(UPSTREAM);
    expect(merged).toContain("export const localTweak = 1;");
    expect(merged).not.toContain("<<<<<<<");

    const backups = readdirSync(path.join(apps.clean, ".standarui/backup"));
    expect(backups).toHaveLength(1);
    const backup = path.join(apps.clean, ".standarui/backup", backups[0] as string);
    expect(readFileSync(path.join(backup, ANATOMY), "utf8")).toBe(localBefore);
    expect(existsSync(path.join(backup, "standarui.lock.json"))).toBe(true);

    const base = readFileSync(path.join(apps.clean, ".standarui/base", ANATOMY), "utf8");
    expect(base).toContain(UPSTREAM);
    expect(base).not.toContain("localTweak");
    expect(readFileSync(path.join(apps.clean, ".standarui/base/manifest.json"), "utf8")).toBe(
      readFileSync(path.join(registryV2, "manifest.json"), "utf8"),
    );
    const lock = JSON.parse(
      readFileSync(path.join(apps.clean, "standarui.lock.json"), "utf8"),
    ) as Lockfile;
    expect(lock.items.select?.version).toBe(NEXT);
    expect(lock.items.select?.files[ANATOMY]).toBe(sha256(base));
    expect(lock.items["core-base"]?.version).toBe(NEXT);
    expect(readFileSync(path.join(apps.clean, "src/standarui", VISUALLY_HIDDEN), "utf8")).toContain(
      CORE_UPSTREAM,
    );
  });

  it("leaves markers on a conflict, backs up the local version and exits 1", async () => {
    const localBefore = readFileSync(anatomyOf(apps.conflict), "utf8");
    const result = await run(apps.conflict, [
      "update",
      "select",
      "--write",
      "--no-install",
      "--no-typecheck",
      "--registry",
      registryV2,
    ]);
    expect(result.code).toBe(1);
    const conflicted = readFileSync(anatomyOf(apps.conflict), "utf8");
    expect(conflicted).toContain("<<<<<<<");
    expect(conflicted).toContain(LOCAL);
    expect(conflicted).toContain(UPSTREAM);

    const backups = readdirSync(path.join(apps.conflict, ".standarui/backup"));
    const backup = path.join(apps.conflict, ".standarui/backup", backups[0] as string);
    expect(readFileSync(path.join(backup, ANATOMY), "utf8")).toBe(localBefore);
  });

  it("typechecks when bunx runs it", async () => {
    const app = await createApp("bunx");
    const bin = path.join(workdir, "bin");
    mkdirSync(bin);
    const runtime = process.execPath;
    const extension = path.extname(runtime);
    copyFileSync(runtime, path.join(bin, `bun${extension}`));
    process.execPath = path.join(bin, `bunx${extension}`);
    try {
      const result = await run(app, [
        "update",
        "select",
        "--write",
        "--no-install",
        "--registry",
        registryV2,
      ]);
      expect(result.err).toBe("");
      expect(result.out).toContain("Typecheck passed.");
      expect(result.code).toBe(0);
    } finally {
      process.execPath = runtime;
    }
  }, 120_000);

  it("keeps the backup out of git", () => {
    const git = (args: readonly string[]) =>
      spawnSync("git", args, { cwd: apps.clean, encoding: "utf8" });
    expect(git(["init"]).status).toBe(0);
    const status = git(["status", "--porcelain", "--untracked-files=all", "--", ".standarui"]);
    expect(status.status).toBe(0);
    expect(status.stdout).toContain(".standarui/base/");
    expect(status.stdout).not.toContain(".standarui/backup/");
  });
});

describe("add with installed items behind the registry", () => {
  const notice = [
    `Installed items behind the registry: core-base ${BASE} -> ${NEXT}`,
    "  Update them with: standarui update core-base",
  ].join("\n");
  const coreBase = (): Record<string, string> => ({
    ...snapshot(path.join(apps.stale, "src/standarui/core/a11y")),
    ...snapshot(path.join(apps.stale, ".standarui/base/core/a11y")),
  });

  it("adds the new item, leaves the installed ones and says how to update them", async () => {
    const before = coreBase();
    const result = await run(apps.stale, [
      "add",
      "button",
      "--no-install",
      "--registry",
      registryV2,
    ]);
    expect(result.err).toBe("");
    expect(result.code).toBe(0);
    expect(result.out).toContain("items: check-mark, button");
    expect(result.out.endsWith(notice)).toBe(true);
    expect(coreBase()).toEqual(before);
  });

  it("says it too when there is nothing to add", async () => {
    const result = await run(apps.stale, [
      "add",
      "select",
      "--no-install",
      "--registry",
      registryV2,
    ]);
    expect(result.code).toBe(0);
    expect(result.out).toContain("Nothing to add");
    expect(result.out).toContain(
      [
        `Installed items behind the registry: core-base ${BASE} -> ${NEXT}, select ${BASE} -> ${NEXT}`,
        "  Update them with: standarui update core-base select",
      ].join("\n"),
    );
  });
});

describe("installed items ahead of the registry", () => {
  it("are neither brought back by update nor called behind by add", async () => {
    const update = await run(apps.newer, ["update", "select", "--registry", registry]);
    expect(update.err).toBe("");
    expect(update.code).toBe(0);
    expect(update.out).toContain(`## select ${NEXT} -> ${BASE}`);
    expect(update.out).not.toContain("## core-base");

    const add = await run(apps.newer, ["add", "button", "--no-install", "--registry", registry]);
    expect(add.err).toBe("");
    expect(add.code).toBe(0);
    expect(add.out).not.toContain("behind the registry");
  });
});

function toCrlf(app: string): void {
  for (const dir of ["src/standarui", ".standarui/base"].map((name) => path.join(app, name))) {
    for (const [file, text] of Object.entries(snapshot(dir))) {
      writeFileSync(path.join(dir, file), text.replaceAll("\r\n", "\n").replaceAll("\n", "\r\n"));
    }
  }
}

const hasBareLf = (text: string): boolean => /(^|[^\r])\n/.test(text);

const changedLines = (text: string): string[] =>
  text.split("\n").filter((line) => /^[+-](?![+-]{2} )/.test(line));

describe("a checkout with CRLF", () => {
  it("sees no change in untouched files", async () => {
    const app = await createApp("crlf-untouched");
    toCrlf(app);
    const update = await run(app, ["update", "--registry", registry]);
    expect(update.err).toBe("");
    expect(update.out).toMatch(/^Plan: \d+ unchanged$/m);
    const diff = await run(app, ["diff", "--registry", registry]);
    expect(diff.out).toBe("No differences.");
  });

  it("diffs the edited line only, merges it and keeps CRLF", async () => {
    const app = await createApp("crlf-merge");
    toCrlf(app);
    writeFileSync(
      anatomyOf(app),
      `${readFileSync(anatomyOf(app), "utf8")}export const localTweak = 1;\r\n`,
    );

    const diff = await run(app, ["diff", "select", "--registry", registry]);
    expect(diff.err).toBe("");
    expect(changedLines(diff.out)).toEqual(["+export const localTweak = 1;"]);

    const result = await run(app, [
      "update",
      "select",
      "--write",
      "--no-install",
      "--no-typecheck",
      "--registry",
      registryV2,
    ]);
    expect(result.err).toBe("");
    expect(result.out).toMatch(
      /merge\s+src\/standarui\/core\/components\/select\/select\.anatomy\.ts/,
    );
    expect(result.code).toBe(0);
    const merged = readFileSync(anatomyOf(app), "utf8");
    expect(merged).toContain(UPSTREAM);
    expect(merged).toContain("export const localTweak = 1;");
    expect(merged).not.toContain("<<<<<<<");
    expect(hasBareLf(merged)).toBe(false);
    const updated = readFileSync(path.join(app, "src/standarui", VISUALLY_HIDDEN), "utf8");
    expect(updated).toContain(CORE_UPSTREAM);
    expect(hasBareLf(updated)).toBe(false);
  });

  it("writes the conflict markers in CRLF", async () => {
    const app = await createApp("crlf-conflict");
    toCrlf(app);
    writeFileSync(anatomyOf(app), readFileSync(anatomyOf(app), "utf8").replace(ORIGINAL, LOCAL));
    const result = await run(app, [
      "update",
      "select",
      "--write",
      "--no-install",
      "--no-typecheck",
      "--registry",
      registryV2,
    ]);
    expect(result.code).toBe(1);
    const conflicted = readFileSync(anatomyOf(app), "utf8");
    expect(conflicted).toContain("<<<<<<< local");
    expect(conflicted.split("<<<<<<<")).toHaveLength(2);
    expect(hasBareLf(conflicted)).toBe(false);
  });
});

function moveFile(target: string, from: string, to: string, key: string): void {
  const read = (name: string) =>
    JSON.parse(readFileSync(path.join(target, "items", `${name}.json`), "utf8")) as {
      version: string;
      files: { layer: string; path: string }[];
    };
  const source = read(from);
  const destination = read(to);
  const index = source.files.findIndex((entry) => `${entry.layer}/${entry.path}` === key);
  if (index === -1) throw new Error(`${key} is not in the ${from} item`);
  destination.files.push(...source.files.splice(index, 1));
  for (const [name, item] of [
    [from, source],
    [to, destination],
  ] as const) {
    item.version = NEXT;
    writeFileSync(path.join(target, "items", `${name}.json`), json(item));
  }
}

describe("a file moved from one item to another", () => {
  const writeFlags = ["--write", "--no-install", "--no-typecheck"];
  const present = (app: string, key: string): boolean[] =>
    ["src/standarui", ".standarui/base"].map((dir) => existsSync(path.join(app, dir, key)));
  const owners = (app: string, key: string): string[] => {
    const lock = JSON.parse(
      readFileSync(path.join(app, "standarui.lock.json"), "utf8"),
    ) as Lockfile;
    return Object.entries(lock.items)
      .filter(([, item]) => Object.hasOwn(item.files, key))
      .map(([name]) => name);
  };
  const registryWith = (name: string, from: string, to: string, key: string): string => {
    const target = path.join(workdir, name);
    cpSync(registry, target, { recursive: true });
    moveFile(target, from, to, key);
    return target;
  };

  it.each([
    ["to an item planned after", "select", "core-base", ANATOMY],
    ["to an item planned before", "core-base", "select", VISUALLY_HIDDEN],
  ])("stays when it moves %s the one that lost it", async (name, from, to, key) => {
    const slug = name.replaceAll(" ", "-");
    const app = await createApp(slug);
    const source = registryWith(`registry-${slug}`, from, to, key);
    const result = await run(app, ["update", "select", ...writeFlags, "--registry", source]);
    expect(result.err).toBe("");
    expect(result.code).toBe(0);
    expect(result.out).not.toMatch(/^\s+removed\s/m);
    expect(present(app, key)).toEqual([true, true]);
    expect(owners(app, key)).toEqual([to]);
  });

  const movedAndChanged = async (name: string) => {
    const app = await createApp(name);
    const source = registryWith(`registry-${name}`, "select", "core-base", ANATOMY);
    bumpItem(source, "core-base", ANATOMY, ORIGINAL, UPSTREAM);
    return { app, source };
  };

  it("is updated when it changed upstream and was not edited", async () => {
    const { app, source } = await movedAndChanged("moved-changed");
    const result = await run(app, ["update", "select", ...writeFlags, "--registry", source]);
    expect(result.err).toBe("");
    expect(result.out).toMatch(/^\s+update\s+\S+select\.anatomy\.ts$/m);
    expect(result.code).toBe(0);
    expect(readFileSync(anatomyOf(app), "utf8")).toContain(UPSTREAM);
  });

  it("is merged when it was edited and changed elsewhere upstream", async () => {
    const { app, source } = await movedAndChanged("moved-edited");
    writeFileSync(
      anatomyOf(app),
      `${readFileSync(anatomyOf(app), "utf8")}export const localTweak = 1;\n`,
    );
    const result = await run(app, ["update", "select", ...writeFlags, "--registry", source]);
    expect(result.err).toBe("");
    expect(result.out).toMatch(/^\s+merge\s+\S+select\.anatomy\.ts$/m);
    expect(result.code).toBe(0);
    const merged = readFileSync(anatomyOf(app), "utf8");
    expect(merged).toContain(UPSTREAM);
    expect(merged).toContain("export const localTweak = 1;");
    expect(merged).not.toContain("<<<<<<<");
  });

  it("is not shown by diff as removed or added when only its owner changed", async () => {
    const app = await createApp("moved-diff");
    const source = registryWith("registry-moved-diff", "select", "core-base", ANATOMY);
    const untouched = await run(app, ["diff", "--registry", source]);
    expect(untouched.err).toBe("");
    expect(untouched.out).toBe("No differences.");

    writeFileSync(
      anatomyOf(app),
      `${readFileSync(anatomyOf(app), "utf8")}export const localTweak = 1;\n`,
    );
    bumpItem(source, "core-base", ANATOMY, ORIGINAL, UPSTREAM);
    const changed = await run(app, ["diff", "--registry", source]);
    expect(changed.out).not.toContain("removed upstream");
    expect(changed.out).not.toContain("added upstream");
    expect(changed.out.match(/^\+export const localTweak = 1;$/gm)).toHaveLength(1);
    expect(changed.out).toContain(`+ * ${UPSTREAM}`);

    const gained = await run(app, ["diff", "core-base", "--registry", source]);
    expect(gained.out).not.toContain("added upstream");
    expect(gained.out).toContain("+export const localTweak = 1;");

    const first = await run(app, ["update", "core-base", ...writeFlags, "--registry", source]);
    expect(first.code).toBe(0);
    const lost = await run(app, ["diff", "select", "--registry", source]);
    expect(lost.out).not.toContain("removed upstream");
  });

  it("stays when the item that gained it was updated first, on its own", async () => {
    const app = await createApp("moved-in-two-steps");
    const source = registryWith("registry-two-steps", "select", "core-base", ANATOMY);
    const first = await run(app, ["update", "core-base", ...writeFlags, "--registry", source]);
    expect(first.code).toBe(0);
    const second = await run(app, ["update", "select", ...writeFlags, "--registry", source]);
    expect(second.err).toBe("");
    expect(second.code).toBe(0);
    expect(second.out).not.toMatch(/^\s+removed\s/m);
    expect(present(app, ANATOMY)).toEqual([true, true]);
    expect(owners(app, ANATOMY)).toEqual(["core-base"]);
  });
});

interface Manifest {
  version: string;
  components: Record<string, { props: Record<string, string[]> }>;
  effects: Record<string, unknown>;
}

const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T;

function buildRegistryPartial(target: string): void {
  cpSync(registryV2, target, { recursive: true });
  bumpItem(target, "button", "core/components/button/button.machine.ts", "", "\n");

  const manifestFile = path.join(target, "manifest.json");
  const manifest = readJson<Manifest>(manifestFile);
  const tables = manifest.components.button?.props;
  const props = tables?.ButtonMachineProps;
  const separator = manifest.components.separator;
  if (tables === undefined || props === undefined || separator === undefined) {
    throw new Error("button or separator is not in the manifest");
  }
  tables.ButtonMachineProps = props.map((name) => (name === "loadingText?" ? "busyText?" : name));
  manifest.components.divider = separator;
  delete manifest.components.separator;
  delete manifest.effects.shake;
  writeFileSync(manifestFile, json(manifest));

  const renamesFile = path.join(target, "renames.json");
  const renames = readJson<{ renames: unknown[] }>(renamesFile);
  renames.renames.push(
    {
      since: NEXT,
      kind: "prop",
      component: "button",
      table: "ButtonMachineProps",
      from: "loadingText?",
      to: "busyText?",
    },
    { since: NEXT, kind: "component", from: "separator", to: "divider" },
  );
  writeFileSync(renamesFile, json(renames));
}

describe("updating some items only", () => {
  it("keeps the API changes of the others to report", async () => {
    const app = await createApp("partial");
    const add = await run(app, [
      "add",
      "button",
      "separator",
      "shake",
      "--no-install",
      "--registry",
      registry,
    ]);
    expect(add.code).toBe(0);
    const source = path.join(workdir, "registry-partial");
    buildRegistryPartial(source);
    const saved = () => readJson<Manifest>(path.join(app, ".standarui/base/manifest.json"));
    const before = saved();
    const upstream = readJson<Manifest>(path.join(source, "manifest.json"));
    const flags = ["--write", "--no-install", "--no-typecheck", "--registry", source];

    const first = await run(app, ["update", "button", ...flags]);
    expect(first.err).toBe("");
    expect(first.code).toBe(0);
    expect(first.out).toContain("`loadingText` → `busyText`");
    expect(saved().version).toBe(upstream.version);
    expect(saved().components.button).toEqual(upstream.components.button);
    expect(saved().components.select).toEqual(before.components.select);
    expect(saved().components.separator).toEqual(before.components.separator);
    expect(saved().components.divider).toBeUndefined();
    expect(saved().effects.shake).toEqual(before.effects.shake);

    const later = await run(app, ["diff", "--registry", source]);
    expect(later.out).not.toContain("busyText");
    expect(later.out).toContain("`cancelLabel` → `dismissLabel`");
    expect(later.out).toContain("composant renommé : `separator` → `divider`");
    expect(later.out).toContain("## shake\n\n- effet retiré");

    const select = await run(app, ["update", "select", ...flags]);
    expect(select.out).toContain("`cancelLabel` → `dismissLabel`");
    const after = await run(app, ["diff", "--registry", source]);
    expect(after.out).not.toContain("dismissLabel");
    expect(after.out).toContain("composant renommé : `separator` → `divider`");

    const all = await run(app, ["update", ...flags]);
    expect(all.err).toBe("");
    expect(readFileSync(path.join(app, ".standarui/base/manifest.json"), "utf8")).toBe(
      readFileSync(path.join(source, "manifest.json"), "utf8"),
    );
  });
});

describe("the typecheck after writing", () => {
  const write = (app: string) =>
    run(app, ["update", "select", "--write", "--no-install", "--registry", registryV2]);

  const splitTsconfig = (app: string): void => {
    renameSync(path.join(app, "tsconfig.json"), path.join(app, "tsconfig.app.json"));
    writeFileSync(
      path.join(app, "tsconfig.json"),
      `{
  // Solution style, as Vite creates it.
  "files": [],
  "references": [{ "path": "./tsconfig.app.json" }, /* more to come */],
}
`,
    );
  };

  it("checks the referenced projects of a solution tsconfig", async () => {
    const app = await createApp("solution");
    splitTsconfig(app);
    const clean = await write(app);
    expect(clean.out).toContain("Typecheck passed.");
    expect(clean.code).toBe(0);

    writeFileSync(path.join(app, "src", "broken.ts"), 'export const broken: number = "no";\n');
    const broken = await write(app);
    expect(broken.out).toContain("Typecheck failed");
    expect(broken.out).toContain("broken.ts");
    expect(broken.code).toBe(1);
  });

  it("finds a typescript hoisted to a parent folder", async () => {
    const app = await createApp("hoisted/apps/web");
    renameSync(path.join(app, "node_modules"), path.join(workdir, "hoisted", "node_modules"));
    const result = await write(app);
    expect(result.err).toBe("");
    expect(result.out).toContain("Typecheck passed.");
    expect(result.code).toBe(0);
  });
});
