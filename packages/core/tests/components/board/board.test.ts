import { describe, expect, it } from "vitest";
import {
  beforeKey,
  columnAt,
  findCard,
  indexAt,
  stepTarget,
} from "../../../src/components/board/board.math";

const card = (key: string) => ({ key, label: key });
const COLUMNS = [
  { key: "todo", label: "To do", items: [card("a"), card("b"), card("c")] },
  { key: "doing", label: "Doing", items: [] },
  { key: "done", label: "Done", items: [card("d")] },
];

describe("board maths", () => {
  it("finds a card", () => {
    expect(findCard(COLUMNS, "b")).toEqual({ column: "todo", index: 1 });
    expect(findCard(COLUMNS, "d")).toEqual({ column: "done", index: 0 });
    expect(findCard(COLUMNS, "z")).toBeUndefined();
  });

  it("names the card the moved one lands in front of, without counting itself", () => {
    expect(beforeKey(COLUMNS, "a", { column: "todo", index: 0 })).toBe("b");
    expect(beforeKey(COLUMNS, "a", { column: "todo", index: 2 })).toBeNull();
    expect(beforeKey(COLUMNS, "a", { column: "done", index: 0 })).toBe("d");
    expect(beforeKey(COLUMNS, "a", { column: "doing", index: 0 })).toBeNull();
  });

  it("steps up and down within the column", () => {
    const from = { column: "todo", index: 1 };
    expect(stepTarget(COLUMNS, "a", from, "up", false)).toEqual({ column: "todo", index: 0 });
    expect(stepTarget(COLUMNS, "a", from, "down", false)).toEqual({ column: "todo", index: 2 });
    expect(stepTarget(COLUMNS, "a", { column: "todo", index: 2 }, "down", false).index).toBe(2);
    expect(stepTarget(COLUMNS, "a", from, "home", false).index).toBe(0);
    expect(stepTarget(COLUMNS, "a", from, "end", false).index).toBe(2);
  });

  it("steps to the next column in reading order, mirrored in RTL", () => {
    const from = { column: "todo", index: 2 };
    expect(stepTarget(COLUMNS, "a", from, "right", false)).toEqual({ column: "doing", index: 0 });
    expect(stepTarget(COLUMNS, "a", from, "left", false)).toEqual(from);
    expect(stepTarget(COLUMNS, "a", from, "left", true)).toEqual({ column: "doing", index: 0 });
    expect(stepTarget(COLUMNS, "a", { column: "done", index: 1 }, "right", true)).toEqual({
      column: "doing",
      index: 0,
    });
  });

  it("takes the column under the pointer, or the nearest one horizontally", () => {
    const rects = [
      { left: 0, top: 0, width: 100, height: 200 },
      { left: 110, top: 0, width: 100, height: 40 },
    ];
    expect(columnAt(rects, 50, 10)).toBe(0);
    expect(columnAt(rects, 150, 180)).toBe(1);
    expect(columnAt(rects, 104, 10)).toBe(0);
    expect(columnAt(rects, 900, 10)).toBe(1);
    expect(columnAt([], 0, 0)).toBe(-1);
  });

  it("lands before the first card whose middle is below the pointer", () => {
    const rects = [
      { top: 0, height: 20 },
      { top: 30, height: 40 },
    ];
    expect(indexAt(rects, 5)).toBe(0);
    expect(indexAt(rects, 15)).toBe(1);
    expect(indexAt(rects, 60)).toBe(2);
    expect(indexAt([], 60)).toBe(0);
  });
});
