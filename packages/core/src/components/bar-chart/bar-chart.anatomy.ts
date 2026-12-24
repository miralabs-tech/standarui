import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type BarChartPart =
  | "root"
  | "plot"
  | "description"
  | "gridline"
  | "group"
  | "bar"
  | "axis"
  | "tickLabel"
  | "categoryLabel"
  | "tooltip"
  | "legend"
  | "legendItem"
  | "legendMarker";

export const anatomy: Anatomy<BarChartPart> = createAnatomy("bar-chart").parts(
  "root",
  "plot",
  "description",
  "gridline",
  "group",
  "bar",
  "axis",
  "tickLabel",
  "categoryLabel",
  "tooltip",
  "legend",
  "legendItem",
  "legendMarker",
);

export const parts: Record<BarChartPart, AnatomyPart> = anatomy.build();

export interface BarChartCssVars {
  // --- written ---
  /** On a tick label: the tick's distance from the top of the plot. */
  "--sui-bar-chart-tick-y": "<percentage>";
  /** On a category label: the group's centre from the left of the plot. */
  "--sui-bar-chart-category-x": "<percentage>";
  /** On the tooltip: the active bar's centre from the left of the plot. */
  "--sui-bar-chart-tooltip-x": "<percentage>";
  /** On the tooltip: the active bar's end from the top of the plot. */
  "--sui-bar-chart-tooltip-y": "<percentage>";
}
