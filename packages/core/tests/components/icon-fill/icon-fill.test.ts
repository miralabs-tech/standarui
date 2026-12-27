import { describe, expect, it } from "vitest";
import { connect } from "../../../src/components/icon-fill/icon-fill";
import { plainNormalizer } from "../node-harness";

describe("icon-fill", () => {
  it("is a meter with a percent text by default", () => {
    const root = connect({ value: 0.6, label: "Used" }, plainNormalizer).getRootProps();

    expect(root).toMatchObject({
      role: "meter",
      "aria-label": "Used",
      "aria-valuemin": 0,
      "aria-valuemax": 1,
      "aria-valuenow": 0.6,
      "aria-valuetext": "60%",
      style: { "--sui-icon-fill": "60%" },
    });
  });

  it("counts NaN as the minimum", () => {
    const root = connect({ value: Number.NaN, label: "Used" }, plainNormalizer).getRootProps();

    expect(root).toMatchObject({
      "aria-valuenow": 0,
      "aria-valuetext": "0%",
      style: { "--sui-icon-fill": "0%" },
    });
  });

  it("clamps to its range", () => {
    expect(connect({ value: 9, label: "a", max: 5 }, plainNormalizer).percent).toBe(100);
  });
});
