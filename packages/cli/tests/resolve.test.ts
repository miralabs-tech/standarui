import { describe, expect, it } from "vitest";
import type { RegistryItem } from "../src/registry-types";
import { type ItemRef, isOlder, resolveItems } from "../src/resolve";

const DEFAULT = "@standarui";

function item(name: string, registryDependencies: string[]): RegistryItem {
  return {
    $schema: "",
    name,
    type: "registry:component",
    version: "0.0.0",
    registryDependencies,
    files: [],
  };
}

const items: Record<string, RegistryItem> = {
  "core-base": item("core-base", []),
  "react-base": item("react-base", ["core-base"]),
  dialog: item("dialog", ["core-base", "react-base", "alert-dialog"]),
  "alert-dialog": item("alert-dialog", ["core-base", "react-base", "dialog"]),
  select: item("select", ["core-base", "react-base"]),
  "acme/card": item("acme/card", ["@standarui/core-base", "@standarui/select"]),
  "acme/bare": item("acme/bare", ["select", "@acme/card"]),
};

function options(): Parameters<typeof resolveItems>[1] {
  return {
    defaultRegistry: DEFAULT,
    load: async (ref: ItemRef) => {
      const found = items[ref.registry === DEFAULT ? ref.name : `acme/${ref.name}`];
      if (found === undefined) throw new Error(`missing ${ref.name}`);
      return found;
    },
  };
}

const names = (resolved: Awaited<ReturnType<typeof resolveItems>>): string[] =>
  resolved.map((entry) => entry.key);

describe("resolveItems", () => {
  it("puts dependencies before the item", async () => {
    expect(names(await resolveItems(["select"], options()))).toEqual([
      "core-base",
      "react-base",
      "select",
    ]);
  });

  it("terminates on a cycle and lists each item once", async () => {
    const resolved = names(await resolveItems(["dialog"], options()));
    expect(resolved.toSorted()).toEqual(["alert-dialog", "core-base", "dialog", "react-base"]);
    expect(new Set(resolved).size).toBe(resolved.length);
  });

  it("follows a namespaced item and its qualified dependencies", async () => {
    expect(names(await resolveItems(["@acme/card"], options()))).toEqual([
      "core-base",
      "react-base",
      "select",
      "@acme/card",
    ]);
  });

  it("sends a bare dependency of a third-party item to @standarui", async () => {
    const resolved = await resolveItems(["@acme/bare"], options());
    expect(resolved.map((entry) => [entry.ref.registry, entry.ref.name])).toEqual([
      ["@standarui", "core-base"],
      ["@standarui", "react-base"],
      ["@standarui", "select"],
      ["@acme", "card"],
      ["@acme", "bare"],
    ]);
  });
});

describe("isOlder", () => {
  it.each([
    ["0.2.9", "0.2.10"],
    ["1.0.0-alpha.9", "1.0.0-alpha.15"],
    ["1.0.0-alpha.15", "1.0.0"],
    ["0.9.0", "1.0.0-alpha.1"],
  ])("finds %s older than %s, and not the reverse", (older, newer) => {
    expect(isOlder(older, newer)).toBe(true);
    expect(isOlder(newer, older)).toBe(false);
  });

  it("does not find an equal version older", () => {
    expect(isOlder("0.2.1", "0.2.1")).toBe(false);
    expect(isOlder("1.0.0-alpha.9", "1.0.0-alpha.9")).toBe(false);
  });
});
