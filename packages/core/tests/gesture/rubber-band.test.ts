import { describe, expect, it } from "vitest";
import { rubberBand } from "../../src/gesture/rubber-band";

const DISTANCES = [0, 1, 5, 20, 100, 500, 5000, 1e9];

describe("rubberBand", () => {
  it("is zero at zero", () => {
    expect(rubberBand(0, 200)).toBe(0);
  });

  it("grows with the distance, always more slowly than it", () => {
    let previous = 0;
    for (const distance of DISTANCES.slice(1)) {
      const drawn = rubberBand(distance, 200);
      expect(drawn).toBeGreaterThan(previous);
      expect(drawn).toBeLessThan(distance);
      previous = drawn;
    }
  });

  it("never passes the dimension", () => {
    for (const distance of DISTANCES) expect(rubberBand(distance, 200)).toBeLessThanOrEqual(200);
  });

  it("starts with a slope below one and flattens", () => {
    expect(rubberBand(1, 200)).toBeLessThan(1);
    expect(rubberBand(101, 200) - rubberBand(100, 200)).toBeLessThan(rubberBand(1, 200));
  });

  it("is odd", () => {
    for (const distance of DISTANCES.slice(1)) {
      expect(rubberBand(-distance, 200)).toBe(-rubberBand(distance, 200));
    }
  });

  it("does not move inside an empty dimension", () => {
    expect(rubberBand(50, 0)).toBe(0);
  });
});
