import { describe, expect, it } from "vitest";
import { formatLevel, levelPercent } from "../../src/utils/level";

describe("level", () => {
  it("clamps and places the value in its range", () => {
    expect(levelPercent(5, 0, 10)).toBe(50);
    expect(levelPercent(-1, 0, 10)).toBe(0);
    expect(levelPercent(20, 0, 10)).toBe(100);
    expect(levelPercent(1, 4, 4)).toBe(100);
  });

  it("formats the level as a percent and anything else as the value", () => {
    expect(formatLevel(0.6, 0, 1, "en-US", { style: "percent" })).toBe("60%");
    expect(formatLevel(620, 0, 1000, "en-US", { style: "unit", unit: "gigabyte" })).toBe("620 GB");
  });
});
