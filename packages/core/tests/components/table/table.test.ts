import { describe, expect, it } from "vitest";
import {
  getEnabledValues,
  getFirstChild,
  getParentRow,
  getRescueRow,
  getRow,
  getTableView,
  getTabStop,
  moveRow,
  type TableView,
} from "../../../src/components/table/table.rows";
import type { TableItem } from "../../../src/components/table/table.types";

const item = (value: string, extra: Partial<TableItem> = {}): TableItem => ({
  value,
  label: value,
  ...extra,
});

const FLAT: readonly TableItem[] = [
  item("a", { disabled: true }),
  item("b"),
  item("c", { disabled: true }),
  item("d"),
  item("e"),
  item("f", { disabled: true }),
];

const TREE: readonly TableItem[] = [
  item("src", {
    children: [
      item("off", { disabled: true }),
      item("lib", { children: [item("util"), item("more")] }),
      item("main"),
    ],
  }),
  item("hidden", { disabled: true, children: [item("inner")] }),
  item("readme"),
];

const view = (expanded: readonly string[] = [], items = TREE): TableView =>
  getTableView(items, expanded);

const row = (from: TableView, value: string) => {
  const found = getRow(from, value);
  if (found === null) throw new Error(`no row "${value}"`);
  return found;
};

describe("getTableView", () => {
  it("returns the same object for the same inputs", () => {
    const expanded = ["src"];
    const first = getTableView(TREE, expanded);
    expect(getTableView(TREE, expanded)).toBe(first);
    expect(getTableView(TREE, ["src", "lib"])).not.toBe(first);
  });

  it("indexes the rows on show and says whether a root row can expand", () => {
    expect(view(["src"]).rows.map((entry) => entry.value)).toEqual([
      "src",
      "off",
      "lib",
      "main",
      "hidden",
      "readme",
    ]);
    expect(view(["src"]).indexes.get("main")).toBe(3);
    expect(view().nested).toBe(true);
    expect(view([], FLAT).nested).toBe(false);
    expect(getEnabledValues(view([], FLAT))).toEqual(["b", "d", "e"]);
  });
});

describe("moveRow", () => {
  const flat = view([], FLAT);

  it("steps over disabled rows", () => {
    expect(moveRow(flat, "b", "next")?.value).toBe("d");
    expect(moveRow(flat, "d", "prev")?.value).toBe("b");
    expect(moveRow(flat, "d", "first")?.value).toBe("b");
    expect(moveRow(flat, "b", "last")?.value).toBe("e");
  });

  it("answers null at both ends", () => {
    expect(moveRow(flat, "b", "prev")).toBeNull();
    expect(moveRow(flat, "e", "next")).toBeNull();
    expect(moveRow(flat, "b", "first")).toBeNull();
    expect(moveRow(flat, "e", "last")).toBeNull();
  });

  it("takes several steps and stops at the end", () => {
    expect(moveRow(flat, "b", "next", 2)?.value).toBe("e");
    expect(moveRow(flat, "b", "next", 10)?.value).toBe("e");
    expect(moveRow(flat, "e", "prev", 10)?.value).toBe("b");
    expect(moveRow(flat, "e", "next", 3)).toBeNull();
  });
});

describe("getFirstChild and getParentRow", () => {
  const open = view(["src", "lib", "hidden"]);

  it("skips a disabled first child", () => {
    expect(getFirstChild(open, row(open, "src"))?.value).toBe("lib");
    expect(getFirstChild(open, row(open, "lib"))?.value).toBe("util");
    expect(getFirstChild(open, row(open, "main"))).toBeNull();
  });

  it("climbs past a disabled parent", () => {
    expect(getParentRow(open, row(open, "util"))?.value).toBe("lib");
    expect(getParentRow(open, row(open, "inner"))).toBeNull();
    expect(getParentRow(open, row(open, "src"))).toBeNull();
  });
});

describe("getRescueRow", () => {
  const open = view(["src", "lib"]);

  it("goes to the collapsed parent", () => {
    expect(getRescueRow(open, view(["src"]), "util")?.value).toBe("lib");
  });

  it("goes to the ancestor collapsed two levels up", () => {
    expect(getRescueRow(open, view(["lib"]), "util")?.value).toBe("src");
  });

  it("takes the next row when the row is deleted, or the previous one when last", () => {
    const items = [item("a"), item("b"), item("c")];
    const before = view([], items);
    expect(getRescueRow(before, view([], [item("a"), item("c")]), "b")?.value).toBe("c");
    expect(getRescueRow(before, view([], [item("a"), item("b")]), "c")?.value).toBe("b");
  });

  it("takes the row in its place under a parent that stays open", () => {
    const branch = (children: TableItem[]) => [item("p", { children }), item("z")];
    const before = view(["p"], branch([item("x"), item("y")]));
    const after = view(["p"], branch([item("y")]));
    expect(getRescueRow(before, after, "x")?.value).toBe("y");
  });

  it("answers null when everything is gone", () => {
    expect(getRescueRow(open, view([], []), "util")).toBeNull();
  });
});

describe("getTabStop", () => {
  const flat = view([], FLAT);

  it("is the highlighted row, else a selected one, else the first enabled", () => {
    expect(getTabStop(flat, "d", new Set(["e"]))).toBe("d");
    expect(getTabStop(flat, null, new Set(["e"]))).toBe("e");
    expect(getTabStop(flat, null, new Set())).toBe("b");
  });

  it("skips disabled rows", () => {
    expect(getTabStop(flat, "c", new Set(["a"]))).toBe("b");
  });

  it("forgets a highlighted row that is no longer shown", () => {
    expect(getTabStop(view(), "util", new Set())).toBe("src");
  });
});
