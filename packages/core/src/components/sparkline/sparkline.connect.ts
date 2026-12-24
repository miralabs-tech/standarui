import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import {
  clampTo,
  createListJoin,
  createNumberFormat,
  finiteOrNull,
  positionPercent,
  toPercent,
} from "../../utils/chart-scale";
import { parts } from "./sparkline.anatomy";
import { getDescriptionId, getRootId } from "./sparkline.dom";
import type { SparklineApi, SparklineBarProps, SparklineSchema } from "./sparkline.types";

const MIN_BAR = 2;

export function connect<T extends PropTypes>(
  service: Service<SparklineSchema>,
  normalize: NormalizeProps<T>,
): SparklineApi<T> {
  const { context, prop, scope } = service;

  const variant = prop("variant");
  const values = prop("values").map(finiteOrNull);
  const present = values.filter((value) => value !== null);
  const rtl = (prop("dir") ?? context.get("dir")) === "rtl";
  const min = finiteOrNull(prop("min")) ?? present.reduce((a, b) => Math.min(a, b), 0);
  const largest =
    present.length === 0 ? 0 : present.reduce((a, b) => Math.max(a, b), -Number.MAX_VALUE);
  const top = finiteOrNull(prop("max")) ?? Math.max(largest, 0);
  const max = top > min ? top : min + 1;
  const gap = clampTo(finiteOrNull(prop("gap")) ?? 0.4, 0, 0.9);
  const step = values.length === 0 ? 0 : 100 / values.length;
  const lastBar = values.reduce<number>((last, value, i) => (value === null ? last : i), -1);
  const describeValues = (): string =>
    createListJoin(prop("locale"))(
      present.map(createNumberFormat(prop("locale"), prop("formatOptions"))),
    );
  const description = prop("description") ?? describeValues();
  const stateAttrs = { "data-variant": variant };

  function linePath(): string {
    let path = "";
    let run: string[] = [];
    const flush = (): void => {
      const first = run[0];
      // A lone point is drawn as a zero-length segment, which a round cap shows as a dot.
      if (first !== undefined)
        path += `M${first}L${(run.length === 1 ? run : run.slice(1)).join("L")}`;
      run = [];
    };
    values.forEach((value, index) => {
      if (value === null) {
        flush();
        return;
      }
      const along = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
      const x = rtl ? 100 - along : along;
      const y = 100 - positionPercent(value, min, max);
      run.push(`${Math.round(x * 1000) / 1000} ${Math.round(y * 1000) / 1000}`);
    });
    flush();
    return path;
  }

  return {
    variant,
    description,

    hasBar: (index: number): boolean => (values[index] ?? null) !== null,

    getRootProps: (): T["svg"] =>
      normalize.svg({
        ...parts.root.attrs,
        ...stateAttrs,
        id: getRootId(scope),
        role: "img",
        "aria-label": prop("label"),
        "aria-describedby": description === "" ? undefined : getDescriptionId(scope),
      }),

    getBarProps: ({ index }: SparklineBarProps): T["svg"] => {
      const value = values[index] ?? 0;
      const base = positionPercent(clampTo(0, min, max), min, max);
      const reach = Math.abs(positionPercent(value, min, max) - base);
      const height = value === 0 ? 0 : Math.max(reach, MIN_BAR);
      const y = clampTo(value < 0 ? 100 - base : 100 - base - height, 0, 100 - height);
      const width = step * (1 - gap);
      const x = index * step + (step * gap) / 2;

      return normalize.svg({
        ...parts.bar.attrs,
        ...stateAttrs,
        "data-index": index,
        "data-last": index === lastBar ? "" : undefined,
        x: toPercent(rtl ? 100 - x - width : x),
        y: toPercent(y),
        width: toPercent(width),
        height: toPercent(height),
      });
    },

    getLineViewportProps: (): T["svg"] =>
      normalize.svg({
        x: "0",
        y: "0",
        width: "100%",
        height: "100%",
        viewBox: "0 0 100 100",
        preserveAspectRatio: "none",
        "aria-hidden": "true",
        overflow: "visible",
      }),

    getLineProps: (): T["path"] =>
      normalize.path({
        ...parts.line.attrs,
        ...stateAttrs,
        d: linePath(),
        fill: "none",
        vectorEffect: "non-scaling-stroke",
      }),

    getDescriptionProps: (): T["element"] =>
      normalize.element({ ...parts.description.attrs, id: getDescriptionId(scope) }),
  };
}
