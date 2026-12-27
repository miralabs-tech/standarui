import { finiteOrNull } from "../../utils/chart-scale";
import type { BarChartBarRef, BarChartMove, ResolvedBarChartMachineProps } from "./bar-chart.types";

export function readValue(
  props: Pick<ResolvedBarChartMachineProps, "data" | "series">,
  bar: BarChartBarRef,
): number | null {
  const row = props.data[bar.index] as Readonly<Record<string, unknown>> | undefined;
  const series = props.series[bar.series];
  return row === undefined || series === undefined ? null : finiteOrNull(row[series.key]);
}

/** The next present bar that way, without wrapping; `null` when there is none. */
export function moveBar(
  props: Pick<ResolvedBarChartMachineProps, "data" | "series">,
  from: BarChartBarRef,
  move: BarChartMove,
): BarChartBarRef | null {
  const groups = props.data.length;
  const candidates: BarChartBarRef[] = [];
  if (move === "prevSeries" || move === "nextSeries") {
    const step = move === "nextSeries" ? 1 : -1;
    for (let s = from.series + step; s >= 0 && s < props.series.length; s += step) {
      candidates.push({ index: from.index, series: s });
    }
  } else {
    const step = move === "prevGroup" || move === "last" ? -1 : 1;
    const start = move === "first" ? 0 : move === "last" ? groups - 1 : from.index + step;
    // The series of each group, the nearest to the current one first, the lower one on a tie.
    const order = props.series
      .map((_, series) => series)
      .sort((a, b) => Math.abs(a - from.series) - Math.abs(b - from.series));
    for (let i = start; i >= 0 && i < groups; i += step) {
      for (const series of order) candidates.push({ index: i, series });
    }
  }
  const found = candidates.find((bar) => readValue(props, bar) !== null) ?? null;
  return found !== null && found.index === from.index && found.series === from.series
    ? null
    : found;
}

export function firstBar(
  props: Pick<ResolvedBarChartMachineProps, "data" | "series">,
): BarChartBarRef | null {
  for (let index = 0; index < props.data.length; index += 1) {
    for (let series = 0; series < props.series.length; series += 1) {
      if (readValue(props, { index, series }) !== null) return { index, series };
    }
  }
  return null;
}
