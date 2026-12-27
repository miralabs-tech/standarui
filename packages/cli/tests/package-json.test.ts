import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { detectInstaller, mergeDependencies } from "../src/package-json";

describe("detectInstaller", () => {
  const root = mkdtempSync(path.join(tmpdir(), "standarui-installer-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const file = (name: string): void => {
    mkdirSync(path.join(root, path.dirname(name)), { recursive: true });
    writeFileSync(path.join(root, name), "");
  };
  file("yarn.lock");
  file("mono/bun.lock");
  file("mono/.git");
  file("mono/apps/x/package.json");
  file("mono/apps/own/package-lock.json");
  file("bare/.git");
  file("bare/apps/x/package.json");

  it("finds the lock file at the root of a monorepo", () => {
    expect(detectInstaller(path.join(root, "mono/apps/x"))).toBe("bun");
  });

  it("lets the nearest lock file win", () => {
    expect(detectInstaller(path.join(root, "mono/apps/own"))).toBe("npm");
  });

  it("does not look above the folder that holds .git", () => {
    expect(detectInstaller(path.join(root, "bare/apps/x"))).toBe("npm");
  });
});

describe("mergeDependencies", () => {
  it("adds missing dependencies in sorted order", () => {
    const { pkg, changed } = mergeDependencies(
      { name: "app", dependencies: { zod: "^3.0.0" } },
      { react: "^19.0.0", "@standarx/nav": "0.4.1" },
    );
    expect(changed).toEqual(["@standarx/nav", "react"]);
    expect(Object.keys(pkg.dependencies as object)).toEqual(["@standarx/nav", "react", "zod"]);
  });

  it("never lowers a version already present", () => {
    const original = { dependencies: { react: "^19.2.0" }, devDependencies: { vite: "7.0.0" } };
    const { pkg, changed } = mergeDependencies(original, { react: "^19.0.0", vite: "^6.0.0" });
    expect(changed).toEqual([]);
    expect(pkg).toEqual(original);
  });

  it("raises a lower version", () => {
    const { pkg, changed } = mergeDependencies(
      { dependencies: { react: "^18.3.0" } },
      {
        react: "^19.0.0",
      },
    );
    expect(changed).toEqual(["react"]);
    expect((pkg.dependencies as Record<string, string>).react).toBe("^19.0.0");
  });

  it("keeps a higher nav version when the range is a caret", () => {
    const original = { dependencies: { "@standarx/nav": "0.4.3" } };
    const { pkg, changed } = mergeDependencies(original, { "@standarx/nav": "^0.4.1" });
    expect(changed).toEqual([]);
    expect(pkg).toEqual(original);
  });

  it("raises a lower nav version to the caret range", () => {
    const { pkg, changed } = mergeDependencies(
      { dependencies: { "@standarx/nav": "0.4.0" } },
      { "@standarx/nav": "^0.4.1" },
    );
    expect(changed).toEqual(["@standarx/nav"]);
    expect((pkg.dependencies as Record<string, string>)["@standarx/nav"]).toBe("^0.4.1");
  });

  it("adds the caret range when nav is absent", () => {
    const { pkg, changed } = mergeDependencies({ dependencies: {} }, { "@standarx/nav": "^0.4.1" });
    expect(changed).toEqual(["@standarx/nav"]);
    expect((pkg.dependencies as Record<string, string>)["@standarx/nav"]).toBe("^0.4.1");
  });

  it("does not repeat a peer dependency in dependencies", () => {
    const original = {
      peerDependencies: { react: "^19", "react-dom": "^19" },
      dependencies: { "@standarx/nav": "0.4.1" },
    };
    const { pkg, changed, lowPeers } = mergeDependencies(original, {
      "@standarx/nav": "^0.4.1",
      react: "^19.0.0",
      "react-dom": "^19.0.0",
    });
    expect(changed).toEqual([]);
    expect(lowPeers).toEqual([]);
    expect(pkg).toEqual(original);
  });

  it.each(["^18", "^18 || ^19", ">=18"])(
    "reports the peer range %s without changing it",
    (range) => {
      const original = { peerDependencies: { react: range } };
      const { pkg, changed, lowPeers } = mergeDependencies(original, { react: "^19.0.0" });
      expect(changed).toEqual([]);
      expect(lowPeers).toEqual(["react"]);
      expect(pkg).toEqual(original);
    },
  );

  it("raises a dev dependency whose peer range is already high enough", () => {
    const { pkg, changed, lowPeers } = mergeDependencies(
      { peerDependencies: { react: "^19" }, devDependencies: { react: "^18.3.0" } },
      { react: "^19.0.0" },
    );
    expect(changed).toEqual(["react"]);
    expect(lowPeers).toEqual([]);
    expect(pkg).toEqual({
      peerDependencies: { react: "^19" },
      devDependencies: { react: "^19.0.0" },
    });
  });
});
