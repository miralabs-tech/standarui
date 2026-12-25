import { describe, expect, it } from "vitest";
import { connect } from "../../../src/components/distribution-bar/distribution-bar.connect";
import { machine } from "../../../src/components/distribution-bar/distribution-bar.machine";
import type {
  DistributionBarApi,
  DistributionBarMachineProps,
  DistributionBarSchema,
} from "../../../src/components/distribution-bar/distribution-bar.types";
import { connectWithoutDom, type PlainPropTypes } from "../node-harness";

type Api = DistributionBarApi<PlainPropTypes>;

const SEGMENTS = [
  { key: "stable", label: "Stable", value: 1005 },
  { key: "serious", label: "Serious", value: 120 },
];

const build = (props: Partial<DistributionBarMachineProps> = {}) =>
  connectWithoutDom<DistributionBarSchema, Api>({
    machine,
    connect,
    id: "d1",
    props: { label: "Patients", segments: SEGMENTS, ...props },
  }).api();

describe("distribution-bar without a DOM", () => {
  it("describes each label, value and share with Intl only", () => {
    const api = build();

    expect(api.getTrackProps()["aria-label"]).toBe("Patients");
    expect(api.description).toBe("Stable 1,005 (89%), Serious 120 (11%)");
  });

  it("stacks segments, mirrored in rtl with logical channels", () => {
    const segment = build({ total: 2250 }).getSegmentProps({ segmentKey: "stable" });
    expect(segment).toMatchObject({ x: "0%", width: "44.6667%" });

    const mirrored = build({ dir: "rtl", total: 2250 }).getSegmentProps({ segmentKey: "stable" });
    expect(mirrored.x).toBe("55.3333%");
    expect(mirrored.style).toMatchObject({ "--sui-distribution-bar-start": "0%" });
  });

  it("draws nothing for zero, negative or missing values", () => {
    const api = build({
      segments: [
        { key: "a", label: "A", value: -4 },
        { key: "b", label: "B", value: Number.NaN },
        { key: "c", label: "C", value: 0 },
      ],
    });

    expect(["a", "b", "c"].map((key) => api.hasSegment(key))).toEqual([false, false, false]);
    expect(api.getValueText("a")).toBe("0");
    expect(api.getValueText("b")).toBe("");
    expect(JSON.stringify(api.getSegmentProps({ segmentKey: "a" }))).not.toContain("NaN");
    expect(build({ segments: [] }).description).toBe("");
  });
});
