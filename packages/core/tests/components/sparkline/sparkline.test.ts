import { describe, expect, it } from "vitest";
import { connect } from "../../../src/components/sparkline/sparkline.connect";
import { machine } from "../../../src/components/sparkline/sparkline.machine";
import type {
  SparklineApi,
  SparklineMachineProps,
  SparklineSchema,
} from "../../../src/components/sparkline/sparkline.types";
import { connectWithoutDom, type PlainPropTypes } from "../node-harness";

type Api = SparklineApi<PlainPropTypes>;

const build = (props: Partial<SparklineMachineProps> = {}) =>
  connectWithoutDom<SparklineSchema, Api>({
    machine,
    connect,
    id: "s1",
    props: { label: "Week", values: [2, null, 4, 0], ...props },
  }).api();

describe("sparkline without a DOM", () => {
  it("is one image named by its label and described by its values", () => {
    const api = build();
    const root = api.getRootProps();

    expect(root.role).toBe("img");
    expect(root["aria-label"]).toBe("Week");
    expect(api.description).toBe("2, 4, 0");
    expect(build({ description: "Rising" }).description).toBe("Rising");
  });

  it("lays bars out from the inline start, mirrored in rtl", () => {
    expect(build().getBarProps({ index: 0 })).toMatchObject({
      x: "5%",
      y: "50%",
      width: "15%",
      height: "50%",
    });
    expect(build({ dir: "rtl" }).getBarProps({ index: 0 }).x).toBe("80%");
  });

  it("skips gaps and keeps a small non-zero bar visible", () => {
    const api = build({ values: [1, 1000, null, 0] });

    expect(api.hasBar(2)).toBe(false);
    expect(api.getBarProps({ index: 0 }).height).toBe("2%");
    expect(api.getBarProps({ index: 3 }).height).toBe("0%");
    expect(api.getBarProps({ index: 3 })["data-last"]).toBe("");
  });

  it("splits the line at gaps and mirrors it", () => {
    expect(build({ variant: "line", values: [0, 4, null, 2] }).getLineProps().d).toBe(
      "M0 100L33.333 0M100 50L100 50",
    );
    expect(build({ variant: "line", values: [0, 4], dir: "rtl" }).getLineProps().d).toBe(
      "M100 100L0 0",
    );
  });

  it("draws an empty plot with no NaN", () => {
    for (const values of [[], [null, Number.NaN], [0, 0], [-3, -1]]) {
      const api = build({ values, variant: "line" });
      expect(JSON.stringify([api.getLineProps(), api.getBarProps({ index: 0 })])).not.toContain(
        "NaN",
      );
    }
    expect(build({ values: [] }).description).toBe("");
  });
});
