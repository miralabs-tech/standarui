import { describe, expect, it } from "vitest";
import { connect } from "../../../src/components/bar-chart/bar-chart.connect";
import { moveBar } from "../../../src/components/bar-chart/bar-chart.data";
import { machine } from "../../../src/components/bar-chart/bar-chart.machine";
import type {
  BarChartApi,
  BarChartMachineProps,
  BarChartSchema,
} from "../../../src/components/bar-chart/bar-chart.types";
import { connectWithoutDom, type PlainPropTypes } from "../node-harness";

type Api = BarChartApi<PlainPropTypes>;

interface Row {
  readonly day: string;
  readonly done: number | null;
  readonly planned: number | null;
}

const DATA: readonly Row[] = [
  { day: "Mon", done: 4, planned: 6 },
  { day: "Tue", done: null, planned: 6 },
  { day: "Wed", done: 7, planned: null },
];

const SERIES = [
  { key: "done", label: "Done" },
  { key: "planned", label: "Planned" },
] as const;

const build = (props: Partial<BarChartMachineProps<Row>> = {}) =>
  connectWithoutDom<BarChartSchema, Api>({
    machine,
    connect,
    id: "b1",
    props: { label: "Tasks", data: DATA, category: "day", series: SERIES, ...props },
  }).api();

describe("bar-chart without a DOM", () => {
  it("is a named group of named images with one tab stop", () => {
    const api = build();

    expect(api.getRootProps()).toMatchObject({ role: "group", "aria-label": "Tasks" });
    expect(api.description).toBe("Done, Planned");
    const bar = api.getBarProps({ index: 0, seriesKey: "done" });
    expect(bar).toMatchObject({ role: "img", "aria-label": "Mon, Done, 4", tabIndex: 0 });
    expect(api.getBarProps({ index: 0, seriesKey: "planned" }).tabIndex).toBe(-1);
    expect(api.hasBar({ index: 1, seriesKey: "done" })).toBe(false);
  });

  it("leaves the series label out when there is one series", () => {
    const api = build({ series: [SERIES[0]] });

    expect(api.getBarProps({ index: 0, seriesKey: "done" })["aria-label"]).toBe("Mon, 4");
    expect(api.description).toBe("");
  });

  it("scales from zero, negatives included, mirrored in rtl", () => {
    const data = [{ day: "Mon", done: -4, planned: 9 }];
    const api = build({ data });

    expect(api.ticks.map((tick) => tick.value)).toEqual([-5, 0, 5, 10]);
    const down = api.getBarProps({ index: 0, seriesKey: "done" });
    expect(down.y).toBe("66.6667%");
    const x = Number.parseFloat(String(down.x));
    const width = Number.parseFloat(String(down.width));
    const mirrored = build({ data, dir: "rtl" }).getBarProps({ index: 0, seriesKey: "done" });
    expect(Number.parseFloat(String(mirrored.x))).toBeCloseTo(100 - x - width, 3);
  });

  it("honours min and max", () => {
    expect(build({ min: 0, max: 20 }).ticks.at(-1)?.value).toBeLessThanOrEqual(20);
  });

  it("draws an empty plot with no NaN", () => {
    for (const data of [[], [{ day: "Mon", done: null, planned: null }]]) {
      const api = build({ data });
      expect(
        JSON.stringify([
          api.ticks,
          api.getTooltipProps(),
          api.getCategoryLabelProps({ index: 0 }),
          api.getGridlineProps({ value: 0 }),
        ]),
      ).not.toContain("NaN");
    }
  });

  it("reaches every bar when the series never share a group", () => {
    const data = [
      { day: "Mon", done: 4, planned: null },
      { day: "Tue", done: null, planned: 6 },
      { day: "Wed", done: 7, planned: null },
      { day: "Thu", done: null, planned: 2 },
    ];
    const walk = (from: { index: number; series: number }, move: "nextGroup" | "prevGroup") => {
      const seen = [from];
      for (let next = moveBar({ data, series: SERIES }, from, move); next !== null; ) {
        seen.push(next);
        next = moveBar({ data, series: SERIES }, next, move);
      }
      return seen;
    };
    const bars = [
      { index: 0, series: 0 },
      { index: 1, series: 1 },
      { index: 2, series: 0 },
      { index: 3, series: 1 },
    ];

    expect(walk({ index: 0, series: 0 }, "nextGroup")).toEqual(bars);
    expect(walk({ index: 3, series: 1 }, "prevGroup")).toEqual([...bars].reverse());
  });

  it("walks over missing bars without wrapping", () => {
    const shape = { data: DATA, series: SERIES };

    expect(moveBar(shape, { index: 0, series: 0 }, "nextGroup")).toEqual({ index: 1, series: 1 });
    expect(moveBar(shape, { index: 2, series: 0 }, "nextGroup")).toBeNull();
    expect(moveBar(shape, { index: 0, series: 0 }, "prevGroup")).toBeNull();
    expect(moveBar(shape, { index: 1, series: 1 }, "prevSeries")).toBeNull();
    expect(moveBar(shape, { index: 0, series: 1 }, "last")).toEqual({ index: 2, series: 0 });
    expect(moveBar(shape, { index: 0, series: 0 }, "first")).toBeNull();
  });
});
