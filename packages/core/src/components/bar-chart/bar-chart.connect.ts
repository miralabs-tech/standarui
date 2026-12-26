import { dataAttr } from "../../dom/attrs";
import { resolveDir } from "../../dom/text-dir";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { isFocusVisibleModality } from "../../nav";
import {
  clampTo,
  createListJoin,
  createNumberFormat,
  finiteOrNull,
  niceTicks,
  positionPercent,
  toPercent,
} from "../../utils/chart-scale";
import { parts } from "./bar-chart.anatomy";
import { firstBar, moveBar, readValue } from "./bar-chart.data";
import { getBarId, getDescriptionId, getRootEl, getRootId, getTooltipId } from "./bar-chart.dom";
import { mirrorMove, sameBar } from "./bar-chart.machine";
import type {
  BarChartApi,
  BarChartBarProps,
  BarChartBarRef,
  BarChartMove,
  BarChartSchema,
} from "./bar-chart.types";

const MIN_BAR = 0.5;

const SLIDE_THRESHOLD = 4;

const KEY_MOVES: Readonly<Record<string, BarChartMove>> = {
  ArrowLeft: "prevGroup",
  ArrowRight: "nextGroup",
  ArrowUp: "prevSeries",
  ArrowDown: "nextSeries",
  Home: "first",
  End: "last",
};

export function connect<T extends PropTypes>(
  service: Service<BarChartSchema>,
  normalize: NormalizeProps<T>,
): BarChartApi<T> {
  const { context, prop, refs, send, scope } = service;

  const locale = prop("locale");
  const data = prop("data");
  const series = prop("series");
  const shape = { data, series };
  const rtl = (prop("dir") ?? context.get("dir")) === "rtl";
  const format = createNumberFormat(locale, prop("formatOptions"));
  let listJoin: ((items: readonly string[]) => string) | undefined;
  const join = (items: readonly string[]): string => {
    listJoin ??= createListJoin(locale);
    return listJoin(items);
  };

  let lowest = 0;
  let highest = 0;
  for (let index = 0; index < data.length; index += 1) {
    for (let s = 0; s < series.length; s += 1) {
      const value = readValue(shape, { index, series: s }) ?? 0;
      lowest = Math.min(lowest, value);
      highest = Math.max(highest, value);
    }
  }
  const min = finiteOrNull(prop("min"));
  const max = finiteOrNull(prop("max"));
  const nice = niceTicks(min ?? lowest, max ?? highest, prop("tickCount"));
  const low = min ?? nice[0] ?? 0;
  const top = max ?? nice[nice.length - 1] ?? 1;
  const high = top > low ? top : low + 1;
  const tickValues = nice.filter((value) => value >= low && value <= high);
  const tickY = (value: number): number => 100 - positionPercent(value, low, high);

  const groupGap = clampTo(finiteOrNull(prop("groupGap")) ?? 0.3, 0, 0.9);
  const barGap = clampTo(finiteOrNull(prop("barGap")) ?? 0.15, 0, 0.9);
  const step = data.length === 0 ? 0 : 100 / data.length;
  const slot = series.length === 0 ? 0 : (step * (1 - groupGap)) / series.length;
  const mirror = (x: number): number => (rtl ? 100 - x : x);
  const base = positionPercent(clampTo(0, low, high), low, high);
  const category = prop("category");

  const getCategory = (index: number): string => {
    const row = data[index] as Readonly<Record<string, unknown>> | undefined;
    return String(row?.[category] ?? "");
  };
  const positions = new Map(series.map((entry, position) => [entry.key, position]));
  const seriesIndex = (key: string): number => positions.get(key) ?? -1;
  const getSeriesLabel = (key: string): string => series[seriesIndex(key)]?.label ?? "";
  const refOf = ({ index, seriesKey }: BarChartBarProps): BarChartBarRef => ({
    index,
    series: seriesIndex(seriesKey),
  });
  const seriesAttrs = (key: string) => ({
    "data-series": seriesIndex(key),
    "data-series-key": key,
  });

  function geometry(bar: BarChartBarRef, value: number) {
    const reach = Math.abs(positionPercent(value, low, high) - base);
    const height = Math.max(reach, MIN_BAR);
    const y = clampTo(value < 0 ? 100 - base : 100 - base - height, 0, 100 - height);
    const width = slot * (1 - barGap);
    const x = bar.index * step + (step * groupGap) / 2 + bar.series * slot + (slot * barGap) / 2;
    return { x: rtl ? 100 - x - width : x, y, width, height };
  }

  /** The nearest bar of the group under the pointer, `null` when the group has none. */
  function barUnder(event: { readonly clientX: number }, plot: Element): BarChartBarRef | null {
    const box = plot.getBoundingClientRect();
    if (box.width === 0) return null;
    const x = clampTo(mirror(((event.clientX - box.left) / box.width) * 100), 0, 100);
    const index = Math.min(Math.floor(x / step), data.length - 1);
    let nearest: BarChartBarRef | null = null;
    let distance = Number.POSITIVE_INFINITY;
    for (let s = 0; s < series.length; s += 1) {
      const bar = { index, series: s };
      const away = Math.abs(x - (index * step + (step * groupGap) / 2 + (s + 0.5) * slot));
      if (away >= distance || readValue(shape, bar) === null) continue;
      nearest = bar;
      distance = away;
    }
    return nearest;
  }

  const readBar = (bar: BarChartBarRef | null): void =>
    send(bar === null ? { type: "BAR.LEAVE" } : { type: "BAR.ENTER", bar });

  const focused = context.get("focused");
  const focusSource = context.get("focusSource");
  const focusVisible = focusSource !== null && isFocusVisibleModality(focusSource);
  const visited = context.get("visited");
  const tabbable =
    visited !== null && readValue(shape, visited) !== null ? visited : firstBar(shape);

  const active = context.get("active");
  const activeValue = active === null ? null : readValue(shape, active);
  const open = active !== null && activeValue !== null;
  const activeSeries = open ? series[active.series] : undefined;
  const activeBar =
    open && activeSeries !== undefined
      ? {
          index: active.index,
          seriesKey: activeSeries.key,
          category: getCategory(active.index),
          seriesLabel: activeSeries.label,
          valueText: format(activeValue),
        }
      : null;

  const description =
    prop("description") ?? (series.length > 1 ? join(series.map((entry) => entry.label)) : "");

  const is = (a: BarChartBarRef | null, b: BarChartBarRef): boolean =>
    a !== null && a.index === b.index && a.series === b.series;

  return {
    ticks: tickValues.map((value) => ({ value, label: format(value) })),
    description,
    activeBar,
    hasBar: (bar: BarChartBarProps): boolean => readValue(shape, refOf(bar)) !== null,
    getCategory,
    getSeriesLabel,

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        id: getRootId(scope),
        role: "group",
        dir: prop("dir"),
        "aria-label": prop("label"),
        "aria-describedby": description === "" ? undefined : getDescriptionId(scope),
        "data-snav": "container",
      }),

    getPlotProps: (): T["svg"] =>
      normalize.svg({
        ...parts.plot.attrs,
        // The browser keeps the page's scroll and its zoom; a slide along the groups is read here.
        style: { touchAction: "pan-y pinch-zoom" },
        onPointerDown(event) {
          if (event.pointerType !== "touch") return;
          refs.set("pointed", null);
          refs.set("touchStart", { x: event.clientX, y: event.clientY });
        },
        // A move and not an entry: the engine reports an entry under a mouse at rest
        // when the tooltip closes, which would open again what Escape has just closed.
        onPointerMove(event) {
          const start = refs.get("touchStart");
          if (event.pointerType === "touch" && start !== null) {
            const across = Math.abs(event.clientX - start.x);
            if (across < SLIDE_THRESHOLD || across <= Math.abs(event.clientY - start.y)) return;
            refs.set("touchStart", null);
          }
          const bar = barUnder(event, event.currentTarget as Element);
          if (sameBar(bar, refs.get("pointed"))) return;
          refs.set("pointed", bar);
          readBar(bar);
        },
        onPointerLeave(event) {
          // A finger leaves as soon as it lifts; a tap would close what it opened.
          if (event.pointerType === "touch") return;
          refs.set("pointed", null);
          send({ type: "BAR.LEAVE" });
        },
        onClick(event) {
          // A click sent by code or by an assistive technology has no place of its own.
          if (event.detail > 0) readBar(barUnder(event, event.currentTarget as Element));
        },
      }),

    getDescriptionProps: (): T["element"] =>
      normalize.element({ ...parts.description.attrs, id: getDescriptionId(scope) }),

    getGridlineProps: ({ value }): T["line"] =>
      normalize.line({
        ...parts.gridline.attrs,
        "data-zero": value === 0 ? "" : undefined,
        "aria-hidden": "true",
        x1: "0",
        x2: "100%",
        y1: toPercent(tickY(value)),
        y2: toPercent(tickY(value)),
      }),

    getGroupProps: ({ index }): T["svg"] =>
      normalize.svg({
        ...parts.group.attrs,
        "data-index": index,
        "data-active": dataAttr(open && active.index === index),
      }),

    getBarProps: (barProps: BarChartBarProps): T["svg"] => {
      const bar = refOf(barProps);
      const value = readValue(shape, bar) ?? 0;
      const box = geometry(bar, value);
      const group = getCategory(bar.index);
      const name =
        series.length > 1
          ? [group, series[bar.series]?.label ?? "", format(value)]
          : [group, format(value)];

      return normalize.svg({
        ...parts.bar.attrs,
        ...seriesAttrs(barProps.seriesKey),
        id: getBarId(scope, bar),
        role: "img",
        "aria-label": join(name),
        tabIndex: is(tabbable, bar) ? 0 : -1,
        "data-index": bar.index,
        "data-negative": dataAttr(value < 0),
        "data-active": dataAttr(open && is(active, bar)),
        "data-focus-visible": dataAttr(is(focused, bar) && focusVisible),
        "data-focus-source": is(focused, bar) ? (focusSource ?? undefined) : undefined,
        x: toPercent(box.x),
        y: toPercent(box.y),
        width: toPercent(box.width),
        height: toPercent(box.height),
        onClick() {
          send({ type: "BAR.ENTER", bar });
        },
        onFocus() {
          send({ type: "BAR.FOCUS", bar });
        },
        onBlur() {
          send({ type: "BAR.BLUR" });
        },
        onKeyDown(event) {
          if (event.defaultPrevented) return;
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          const move = KEY_MOVES[event.key];
          if (move === undefined) return;
          const resolved = mirrorMove(move, resolveDir(prop("dir"), getRootEl(scope)));
          if (moveBar(shape, bar, resolved) === null) return;
          event.preventDefault();
          send({ type: "BAR.NAVIGATE", bar, move: resolved });
        },
      });
    },

    getAxisProps: (): T["element"] =>
      normalize.element({ ...parts.axis.attrs, "aria-hidden": "true" }),

    getTickLabelProps: ({ value }): T["element"] =>
      normalize.element({
        ...parts.tickLabel.attrs,
        "data-zero": value === 0 ? "" : undefined,
        "aria-hidden": "true",
        style: { "--sui-bar-chart-tick-y": toPercent(tickY(value)) },
      }),

    getCategoryLabelProps: ({ index }): T["element"] =>
      normalize.element({
        ...parts.categoryLabel.attrs,
        "data-index": index,
        "data-active": dataAttr(open && active.index === index),
        "aria-hidden": "true",
        style: { "--sui-bar-chart-category-x": toPercent(mirror((index + 0.5) * step)) },
      }),

    getTooltipProps: (): T["element"] => {
      const value = activeValue ?? 0;
      const box = open ? geometry(active, value) : null;

      return normalize.element({
        ...parts.tooltip.attrs,
        ...(activeBar === null ? {} : seriesAttrs(activeBar.seriesKey)),
        id: getTooltipId(scope),
        "aria-hidden": "true",
        "data-state": open ? "open" : "closed",
        "data-negative": dataAttr(open && value < 0),
        style:
          box === null
            ? undefined
            : {
                "--sui-bar-chart-tooltip-x": toPercent(box.x + box.width / 2),
                "--sui-bar-chart-tooltip-y": toPercent(value < 0 ? box.y + box.height : box.y),
              },
        onPointerEnter() {
          send({ type: "TOOLTIP.ENTER" });
        },
        onPointerLeave(event) {
          if (event.pointerType !== "touch") send({ type: "TOOLTIP.LEAVE" });
        },
      });
    },

    getLegendProps: (): T["element"] => normalize.element({ ...parts.legend.attrs }),

    getLegendItemProps: ({ seriesKey }): T["element"] =>
      normalize.element({ ...parts.legendItem.attrs, ...seriesAttrs(seriesKey) }),

    getLegendMarkerProps: ({ seriesKey }): T["element"] =>
      normalize.element({
        ...parts.legendMarker.attrs,
        ...seriesAttrs(seriesKey),
        "aria-hidden": "true",
      }),
  };
}
