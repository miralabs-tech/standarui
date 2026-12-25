import { describe, expect, it } from "vitest";
import { createListJoin, niceTicks, positionPercent } from "../../src/utils/chart-scale";

describe("niceTicks", () => {
  it.each([
    [0, 7, [0, 2.5, 5, 7.5]],
    [0, 0, [0, 0.5, 1]],
    [-4, 9, [-5, 0, 5, 10]],
    [-7, 0, [-7.5, -5, -2.5, 0]],
    [0, 1_000_000_000, [0, 500_000_000, 1_000_000_000]],
  ])("covers %d..%d", (min, max, ticks) => {
    expect(niceTicks(min, max)).toEqual(ticks);
  });

  it("stays finite on the widest span and on garbage", () => {
    for (const ticks of [
      niceTicks(-Number.MAX_VALUE, Number.MAX_VALUE),
      niceTicks(Number.NaN, Number.POSITIVE_INFINITY),
    ]) {
      expect(ticks.length).toBeGreaterThan(1);
      expect(ticks.every((tick) => !Number.isNaN(tick))).toBe(true);
    }
  });
});

describe("positionPercent", () => {
  it("never answers NaN", () => {
    expect(positionPercent(1, 1, 1)).toBe(0);
    expect(positionPercent(0, -Number.MAX_VALUE, Number.MAX_VALUE)).toBe(50);
  });
});

describe("createListJoin", () => {
  it("adds no conjunction in English", () => {
    expect(createListJoin("en-US")(["a", "b", "c"])).toBe("a, b, c");
  });
});
