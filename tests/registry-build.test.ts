import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildRegistry,
  collectRegistry,
  outdatedRegistryMessage,
  readCommittedRegistry,
} from "../scripts/registry-build";

const root = path.resolve(import.meta.dirname, "..");

describe("outdatedRegistryMessage", () => {
  it("accepts an identical registry", () => {
    expect(outdatedRegistryMessage(new Map([["a", "1"]]), new Map([["a", "1"]]))).toBeNull();
  });

  it("names the drifted files and says how to fix it", () => {
    const message = outdatedRegistryMessage(
      new Map([["registry/items/a.json", "1"]]),
      new Map([["registry/items/a.json", "2"]]),
    );
    expect(message).toContain("registry/items/a.json");
    expect(message).toContain("bun run registry:build");
  });

  it("flags a file that is no longer produced", () => {
    expect(outdatedRegistryMessage(new Map([["old", "1"]]), new Map())).toContain("old");
  });
});

describe("the committed registry", () => {
  it("matches what the generator produces from the source", () => {
    expect(outdatedRegistryMessage(readCommittedRegistry(root), buildRegistry(root))).toBeNull();
  });
});

describe("the registry items", () => {
  const { items, sources } = collectRegistry(root);

  it("finds no test-side file under a package's src", () => {
    const testSide = /\.(test|bench|parity|typecheck|harness)\.tsx?$|(^|-)harness\.tsx?$/;
    const packagesDir = path.join(root, "packages");
    const files = readdirSync(packagesDir)
      .map((name) => path.join(packagesDir, name, "src"))
      .filter((dir) => existsSync(dir))
      .flatMap((dir) =>
        readdirSync(dir, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name))),
      );
    expect(files.length).toBeGreaterThan(100);
    expect(
      files.filter((file) => testSide.test(path.basename(file))),
      "such a file would ship in the registry and never run: move it to packages/<name>/tests",
    ).toEqual([]);
  });

  it("only depends on items that exist", () => {
    const names = new Set(items.map((entry) => entry.name));
    for (const entry of items) {
      for (const dependency of entry.registryDependencies) {
        expect(names.has(dependency), `${entry.name} -> ${dependency}`).toBe(true);
      }
    }
  });

  it("puts every source file in exactly one item", () => {
    const owners = new Map<string, string[]>();
    for (const entry of items) {
      for (const file of entry.files) {
        const key = `${file.layer}:${file.path}`;
        owners.set(key, [...(owners.get(key) ?? []), entry.name]);
      }
    }
    for (const file of sources) {
      expect(owners.get(file.key), file.key).toHaveLength(1);
    }
    expect(owners.size).toBe(sources.length);
  });

  it("keeps every base file free of component imports", () => {
    expect(collectRegistry(root).baseImportsOfComponents).toEqual([]);
  });

  it("moves a base file that only components import into the component it imports", () => {
    const { movedIntoComponents } = collectRegistry(root);
    expect(movedIntoComponents.get("react:checkbox-group-context.tsx")).toBe("checkbox");
    const checkbox = items.find((entry) => entry.name === "checkbox");
    expect(checkbox?.files.map((file) => file.path)).toContain("checkbox-group-context.tsx");
    const reactBase = items.find((entry) => entry.name === "react-base");
    expect(reactBase?.files.map((file) => file.path)).not.toContain("checkbox-group-context.tsx");
  });

  it("gives each effect its own item, out of the bases", () => {
    const effects = items.filter((entry) => entry.type === "registry:effect");
    expect(effects.map((entry) => entry.name)).toContain("magnetic");
    for (const entry of effects) {
      expect(entry.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
        `core:effects/${entry.name}.ts`,
      ]);
      expect(entry.registryDependencies).toEqual(["core-base"]);
    }
    expect(new Set(items.map((entry) => entry.name)).size).toBe(items.length);
    expect(collectRegistry(root).importsOfEffects).toEqual([]);
  });

  it("gives each site sheet its own item, out of the bases", () => {
    const filesOf = (name: string): string[] | undefined =>
      items.find((entry) => entry.name === name)?.files.map((file) => `${file.layer}:${file.path}`);
    const base = items.find((entry) => entry.name === "site-base");
    expect(base?.type).toBe("registry:base");
    expect(base?.registryDependencies).toEqual([]);
    expect(filesOf("site-base")).toEqual(["styles:site/base.css"]);
    const reveal = items.find((entry) => entry.name === "scroll-reveal");
    expect(reveal?.type).toBe("registry:site");
    expect(reveal?.registryDependencies).toEqual(["site-base"]);
    expect(filesOf("scroll-reveal")).toEqual(["styles:site/scroll-reveal.css"]);
    expect(filesOf("core-base")?.filter((file) => file.includes("site/"))).toEqual([]);
  });

  it("puts the code of a site effect in the item of its sheet", () => {
    const entry = items.find((candidate) => candidate.name === "stacked-cards");
    expect(entry?.type).toBe("registry:site");
    expect(entry?.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
      "core:site/stacked-cards.ts",
      "styles:site/stacked-cards.css",
    ]);
    expect(entry?.registryDependencies).toEqual(["core-base", "site-base"]);
    const base = items.find((candidate) => candidate.name === "core-base");
    expect(base?.files.filter((file) => file.path.startsWith("site/"))).toEqual([]);
  });

  it.each(["circle-reveal", "liquid-reveal"])(
    "makes %s depend on the effect its module uses",
    (name) => {
      const entry = items.find((candidate) => candidate.name === name);
      expect(entry?.type).toBe("registry:site");
      expect(entry?.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
        `core:site/${name}.ts`,
        `styles:site/${name}.css`,
      ]);
      expect(entry?.registryDependencies).toEqual(["core-base", "site-base", "spotlight"]);
    },
  );

  it("gives the scroll video its module and its sheet", () => {
    const entry = items.find((candidate) => candidate.name === "scroll-video");
    expect(entry?.type).toBe("registry:site");
    expect(entry?.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
      "core:site/scroll-video.ts",
      "styles:site/scroll-video.css",
    ]);
    expect(entry?.registryDependencies).toEqual(["core-base", "site-base"]);
  });

  it("puts the React module of a site effect in the item of its sheet", () => {
    const entry = items.find((candidate) => candidate.name === "split-text");
    expect(entry?.type).toBe("registry:site");
    expect(entry?.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
      "react:site/split-text.tsx",
      "styles:site/split-text.css",
    ]);
    expect(entry?.registryDependencies).toEqual(["core-base", "react-base", "site-base"]);
    const base = items.find((candidate) => candidate.name === "react-base");
    expect(base?.files.filter((file) => file.path.startsWith("site/"))).toEqual([]);
  });

  it("makes a site effect depend on the component its module uses", () => {
    const entry = items.find((candidate) => candidate.name === "marquee");
    expect(entry?.type).toBe("registry:site");
    expect(entry?.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
      "react:site/marquee.tsx",
      "styles:site/marquee.css",
    ]);
    expect(entry?.registryDependencies).toEqual(["core-base", "react-base", "site-base", "toggle"]);
  });

  it("gives particles the toggle their button is made of", () => {
    const entry = items.find((candidate) => candidate.name === "particles");
    expect(entry?.type).toBe("registry:site");
    expect(entry?.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
      "react:site/particles.tsx",
      "styles:site/particles.css",
    ]);
    expect(entry?.registryDependencies).toEqual(["core-base", "react-base", "site-base", "toggle"]);
  });

  it("gives a flip card the toggle its button is made of", () => {
    const entry = items.find((candidate) => candidate.name === "flip-card");
    expect(entry?.type).toBe("registry:site");
    expect(entry?.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
      "react:site/flip-card.tsx",
      "styles:site/flip-card.css",
    ]);
    expect(entry?.registryDependencies).toEqual(["core-base", "react-base", "site-base", "toggle"]);
  });

  it("gives a cylinder carousel the button its two buttons are made of", () => {
    const entry = items.find((candidate) => candidate.name === "cylinder-carousel");
    expect(entry?.type).toBe("registry:site");
    expect(entry?.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
      "react:site/cylinder-carousel.tsx",
      "styles:site/cylinder-carousel.css",
    ]);
    expect(entry?.registryDependencies).toEqual(["core-base", "react-base", "button", "site-base"]);
  });

  it("gives an image sphere the button its two buttons are made of", () => {
    const entry = items.find((candidate) => candidate.name === "image-sphere");
    expect(entry?.type).toBe("registry:site");
    expect(entry?.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
      "core:site/image-sphere.ts",
      "react:site/image-sphere.tsx",
      "styles:site/image-sphere.css",
    ]);
    expect(entry?.registryDependencies).toEqual(["core-base", "react-base", "button", "site-base"]);
  });

  it("gives an image tunnel its module, its component and its sheet", () => {
    const entry = items.find((candidate) => candidate.name === "image-tunnel");
    expect(entry?.type).toBe("registry:site");
    expect(entry?.files.map((file) => `${file.layer}:${file.path}`)).toEqual([
      "core:site/image-tunnel.ts",
      "react:site/image-tunnel.tsx",
      "styles:site/image-tunnel.css",
    ]);
    expect(entry?.registryDependencies).toEqual(["core-base", "react-base", "site-base"]);
  });

  it("refuses the code of a site effect that has no sheet", () => {
    const copy = mkdtempSync(path.join(tmpdir(), "standarui-registry-"));
    try {
      for (const layer of ["core", "react"]) {
        for (const part of ["package.json", "src"]) {
          const from = path.join("packages", layer, part);
          cpSync(path.join(root, from), path.join(copy, from), { recursive: true });
        }
      }
      writeFileSync(path.join(copy, "packages/core/src/site/orphan.ts"), "export const a = 1;\n");
      expect(() => collectRegistry(copy)).toThrow("core:site/orphan.ts");
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  }, 60_000);

  it("leaves checkbox-group depending on checkbox through the component graph", () => {
    const group = items.find((entry) => entry.name === "checkbox-group");
    expect(group?.registryDependencies).toContain("checkbox");
  });
});
