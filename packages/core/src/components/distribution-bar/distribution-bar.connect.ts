import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import {
  createListJoin,
  createNumberFormat,
  finiteOrNull,
  toPercent,
} from "../../utils/chart-scale";
import { parts } from "./distribution-bar.anatomy";
import { getDescriptionId, getRootId } from "./distribution-bar.dom";
import type {
  DistributionBarApi,
  DistributionBarSchema,
  DistributionBarSegmentProps,
} from "./distribution-bar.types";

export function connect<T extends PropTypes>(
  service: Service<DistributionBarSchema>,
  normalize: NormalizeProps<T>,
): DistributionBarApi<T> {
  const { context, prop, scope } = service;

  const locale = prop("locale");
  const rtl = (prop("dir") ?? context.get("dir")) === "rtl";
  const segments = prop("segments").map((segment) => {
    const value = finiteOrNull(segment.value);
    return { ...segment, value: value === null ? null : Math.max(value, 0) };
  });
  const sum = segments.reduce((total, segment) => total + (segment.value ?? 0), 0);
  const whole = Math.max(sum, finiteOrNull(prop("total")) ?? 0);

  let start = 0;
  const entries = segments.map((segment, index) => {
    const share = whole > 0 ? (segment.value ?? 0) / whole : 0;
    const entry = { ...segment, index, share, start: start * 100, size: share * 100 };
    start += share;
    return entry;
  });
  const drawn = entries.filter((entry) => entry.size > 0);
  const find = (key: string) => entries.find((entry) => entry.key === key);
  const format = createNumberFormat(locale, prop("formatOptions"));

  function describeSegments(): string {
    const percent = createNumberFormat(locale, { style: "percent", maximumFractionDigits: 0 });
    return createListJoin(locale)(
      entries.flatMap((entry) =>
        entry.value === null
          ? []
          : [`${entry.label} ${format(entry.value)} (${percent(entry.share)})`],
      ),
    );
  }
  const description = prop("description") ?? describeSegments();

  const itemAttrs = (key: string) => ({
    "data-key": key,
    "data-index": find(key)?.index,
  });

  return {
    description,
    hasSegment: (key: string): boolean => (find(key)?.size ?? 0) > 0,
    getLabel: (key: string): string => find(key)?.label ?? "",
    getValueText: (key: string): string => {
      const value = find(key)?.value ?? null;
      return value === null ? "" : format(value);
    },

    getRootProps: (): T["element"] =>
      normalize.element({ ...parts.root.attrs, id: getRootId(scope), dir: prop("dir") }),

    getTrackProps: (): T["svg"] =>
      normalize.svg({
        ...parts.track.attrs,
        role: "img",
        "aria-label": prop("label"),
        "aria-describedby": description === "" ? undefined : getDescriptionId(scope),
      }),

    getSegmentProps: ({ segmentKey }: DistributionBarSegmentProps): T["svg"] => {
      const entry = find(segmentKey);
      const from = entry?.start ?? 0;
      const size = entry?.size ?? 0;
      return normalize.svg({
        ...parts.segment.attrs,
        ...itemAttrs(segmentKey),
        "data-first": drawn[0]?.key === segmentKey ? "" : undefined,
        "data-last": drawn[drawn.length - 1]?.key === segmentKey ? "" : undefined,
        x: toPercent(rtl ? 100 - from - size : from),
        y: "0",
        width: toPercent(size),
        height: "100%",
        style: {
          "--sui-distribution-bar-start": toPercent(from),
          "--sui-distribution-bar-size": toPercent(size),
        },
      });
    },

    getDescriptionProps: (): T["element"] =>
      normalize.element({ ...parts.description.attrs, id: getDescriptionId(scope) }),

    getLegendProps: (): T["element"] => normalize.element({ ...parts.legend.attrs }),

    getLegendItemProps: ({ segmentKey }: DistributionBarSegmentProps): T["element"] =>
      normalize.element({ ...parts.legendItem.attrs, ...itemAttrs(segmentKey) }),

    getLegendMarkerProps: ({ segmentKey }: DistributionBarSegmentProps): T["element"] =>
      normalize.element({
        ...parts.legendMarker.attrs,
        ...itemAttrs(segmentKey),
        "aria-hidden": "true",
      }),

    getLegendLabelProps: ({ segmentKey }: DistributionBarSegmentProps): T["element"] =>
      normalize.element({ ...parts.legendLabel.attrs, ...itemAttrs(segmentKey) }),

    getLegendValueProps: ({ segmentKey }: DistributionBarSegmentProps): T["element"] =>
      normalize.element({ ...parts.legendValue.attrs, ...itemAttrs(segmentKey) }),
  };
}
