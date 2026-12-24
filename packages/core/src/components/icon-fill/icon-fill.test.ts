import { describe, expect, it } from "vitest";
import { plainNormalizer } from "../node-harness";
import { connect } from "./icon-fill";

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

  it("clamps to its range", () => {
    expect(connect({ value: 9, label: "a", max: 5 }, plainNormalizer).percent).toBe(100);
  });
});
