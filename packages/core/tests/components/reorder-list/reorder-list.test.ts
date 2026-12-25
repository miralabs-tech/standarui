import { describe, expect, it } from "vitest";
import {
  moveKey,
  shiftsFor,
  targetIndex,
} from "../../../src/components/reorder-list/reorder-list.math";

const RECTS = [
  { top: 0, height: 20 },
  { top: 24, height: 60 },
  { top: 88, height: 20 },
];

describe("reorder-list maths", () => {
  it("moves a key", () => {
    expect(moveKey(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveKey(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  });

  it("passes an item once the leading edge crosses its middle", () => {
    expect(targetIndex(RECTS, 0, 30)).toBe(0);
    expect(targetIndex(RECTS, 0, 36)).toBe(1);
    expect(targetIndex(RECTS, 0, 500)).toBe(2);
    expect(targetIndex(RECTS, 2, -40)).toBe(1);
    expect(targetIndex(RECTS, 2, -500)).toBe(0);
  });

  it("makes room of the dragged item's height and the gap", () => {
    expect(shiftsFor(RECTS, 0, 2)).toEqual([0, -24, -24]);
    expect(shiftsFor(RECTS, 1, 0)).toEqual([64, 0, 0]);
    expect(shiftsFor(RECTS, 1, 1)).toEqual([0, 0, 0]);
  });
});
