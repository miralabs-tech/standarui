import { describe, expect, it } from "vitest";
import { getTreeIntentAction, getTreeKeyAction, getTreeRows } from "../../src/collection/tree";

interface Node {
  readonly value: string;
  readonly children?: readonly Node[];
}

const NODES: readonly Node[] = [
  { value: "src", children: [{ value: "lib", children: [{ value: "a" }] }, { value: "b" }] },
  { value: "empty", children: [] },
  { value: "readme" },
];

const values = (expanded: readonly string[]): string[] =>
  getTreeRows(NODES, expanded).map((row) => row.value);

describe("getTreeRows", () => {
  it("lists the visible rows only, in order", () => {
    expect(values([])).toEqual(["src", "empty", "readme"]);
    expect(values(["src"])).toEqual(["src", "lib", "b", "empty", "readme"]);
    expect(values(["src", "lib"])).toEqual(["src", "lib", "a", "b", "empty", "readme"]);
    expect(values(["lib"])).toEqual(["src", "empty", "readme"]);
  });

  it("places each row among its siblings", () => {
    const rows = getTreeRows(NODES, ["src", "lib"]);
    expect(
      rows.map((row) => [row.value, row.parent, row.level, row.position, row.size, row.expanded]),
    ).toEqual([
      ["src", null, 1, 1, 3, true],
      ["lib", "src", 2, 1, 2, true],
      ["a", "lib", 3, 1, 1, undefined],
      ["b", "src", 2, 2, 2, undefined],
      ["empty", null, 1, 2, 3, false],
      ["readme", null, 1, 3, 3, undefined],
    ]);
  });
});

describe("tree actions", () => {
  it("expands with the right arrow and collapses with the left, mirrored in rtl", () => {
    expect(getTreeKeyAction("ArrowRight", "ltr")).toBe("expand");
    expect(getTreeKeyAction("ArrowLeft", "ltr")).toBe("collapse");
    expect(getTreeKeyAction("ArrowRight", "rtl")).toBe("collapse");
    expect(getTreeKeyAction("ArrowLeft", "rtl")).toBe("expand");
    expect(getTreeKeyAction("ArrowDown", "ltr")).toBeNull();
  });

  it("answers the d-pad the same way", () => {
    expect(getTreeIntentAction("moveRight", "ltr")).toBe("expand");
    expect(getTreeIntentAction("moveLeft", "ltr")).toBe("collapse");
    expect(getTreeIntentAction("moveRight", "rtl")).toBe("collapse");
    expect(getTreeIntentAction("moveDown", "ltr")).toBeNull();
  });
});
