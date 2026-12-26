import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { IntentScopeHost } from "../../nav";
import type { Direction, InputModality } from "../../types";

/** The keys of a row that can name its group. */
export type BarChartCategoryKey<Row> = [keyof Row] extends [never]
  ? string
  : {
      [K in keyof Row]-?: Row[K] extends string | number ? K : never;
    }[keyof Row] &
      string;

/** The keys of a row that can be drawn as a bar. */
export type BarChartValueKey<Row> = [keyof Row] extends [never]
  ? string
  : {
      [K in keyof Row]-?: Row[K] extends number | null | undefined ? K : never;
    }[keyof Row] &
      string;

export interface BarChartSeries {
  readonly key: string;
  readonly label: string;
}

export interface BarChartActiveDetails {
  /** The position of the row in `data`. */
  readonly index: number;
  readonly seriesKey: string;
}

export interface BarChartMachineProps<Row extends object = object> {
  /** The chart's accessible name. A chart without one is an accessibility error. */
  readonly label: string;
  /** Replaces the default description, which lists the series when there are several. */
  readonly description?: string | undefined;
  /** One row per group. */
  readonly data: readonly Row[];
  /** The key of the row that names its group. */
  readonly category: BarChartCategoryKey<Row>;
  readonly series: readonly (BarChartSeries & { readonly key: BarChartValueKey<Row> })[];
  /** Replaces the lower end of the scale, which always includes 0 otherwise. */
  readonly min?: number | undefined;
  /** Replaces the upper end of the scale. */
  readonly max?: number | undefined;
  /** How many intervals the value axis aims for, 3 by default. */
  readonly tickCount?: number | undefined;
  /** The space between groups, as a fraction of a group's step. 0.3 by default. */
  readonly groupGap?: number | undefined;
  /** The space between the bars of a group, as a fraction of a bar's slot. 0.15 by default. */
  readonly barGap?: number | undefined;
  readonly locale?: string | undefined;
  readonly formatOptions?: Intl.NumberFormatOptions | undefined;
  readonly dir?: Direction | undefined;
  /** Where the d-pad arrives from. `null` when the app runs no input system. */
  readonly intents?: IntentScopeHost | null | undefined;
  readonly onActiveChange?: ((details: BarChartActiveDetails | null) => void) | undefined;
}

export interface ResolvedBarChartMachineProps {
  readonly label: string;
  readonly description?: string | undefined;
  readonly data: readonly object[];
  readonly category: string;
  readonly series: readonly BarChartSeries[];
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly tickCount: number;
  readonly groupGap: number;
  readonly barGap: number;
  readonly locale: string;
  readonly formatOptions: Intl.NumberFormatOptions;
  readonly dir?: Direction | undefined;
  readonly intents: IntentScopeHost | null;
  readonly onActiveChange?: ((details: BarChartActiveDetails | null) => void) | undefined;
}

/** A bar by the position of its row and of its series. */
export interface BarChartBarRef {
  readonly index: number;
  readonly series: number;
}

export type BarChartMove =
  | "prevGroup"
  | "nextGroup"
  | "prevSeries"
  | "nextSeries"
  | "first"
  | "last";

export interface BarChartSchema extends MachineSchema {
  state: "closed" | "open" | "leaving";
  props: ResolvedBarChartMachineProps;
  context: {
    dir: Direction;
    active: BarChartBarRef | null;
    hovered: BarChartBarRef | null;
    focused: BarChartBarRef | null;
    visited: BarChartBarRef | null;
    focusSource: InputModality | null;
  };
  refs: {
    /** The bar the pointer last read, so that only a move to another one is news. */
    pointed: BarChartBarRef | null;
    /** Where a finger landed, until its slide is known to run along the groups. */
    touchStart: { readonly x: number; readonly y: number } | null;
  };
  event:
    | { type: "BAR.ENTER"; bar: BarChartBarRef }
    | { type: "BAR.LEAVE" }
    | { type: "BAR.FOCUS"; bar: BarChartBarRef }
    | { type: "BAR.BLUR" }
    | { type: "BAR.NAVIGATE"; bar: BarChartBarRef; move: BarChartMove }
    | { type: "TOOLTIP.ENTER" }
    | { type: "TOOLTIP.LEAVE" }
    | { type: "TOOLTIP.DISMISS" }
    | { type: "CLOSE.ELAPSED" }
    | { type: "DIR.SYNC" };
  guard: "isHovering" | "isFocused";
  action:
    | "setHovered"
    | "setFocused"
    | "clearFocused"
    | "leaveHover"
    | "close"
    | "navigate"
    | "syncDir";
  effect: "trackDir" | "trackModality" | "captureIntents" | "trackDismissable" | "waitCloseDelay";
}

export interface BarChartTick {
  readonly value: number;
  readonly label: string;
}

export interface BarChartBarState {
  readonly category: string;
  readonly seriesLabel: string;
  readonly valueText: string;
}

export interface BarChartBarProps {
  readonly index: number;
  readonly seriesKey: string;
}

export interface BarChartApi<T extends PropTypes = PropTypes> {
  readonly ticks: readonly BarChartTick[];
  /** Empty when there is nothing to describe. */
  readonly description: string;
  /** The bar the tooltip shows, `null` while it is closed. */
  readonly activeBar: (BarChartBarState & BarChartBarProps) | null;
  /** False for a null or missing value: render no bar. */
  hasBar(props: BarChartBarProps): boolean;
  getCategory(index: number): string;
  getSeriesLabel(seriesKey: string): string;
  getRootProps(): T["element"];
  getPlotProps(): T["svg"];
  getDescriptionProps(): T["element"];
  getGridlineProps(props: { readonly value: number }): T["line"];
  getGroupProps(props: { readonly index: number }): T["svg"];
  getBarProps(props: BarChartBarProps): T["svg"];
  getAxisProps(): T["element"];
  getTickLabelProps(props: { readonly value: number }): T["element"];
  getCategoryLabelProps(props: { readonly index: number }): T["element"];
  getTooltipProps(): T["element"];
  getLegendProps(): T["element"];
  getLegendItemProps(props: { readonly seriesKey: string }): T["element"];
  getLegendMarkerProps(props: { readonly seriesKey: string }): T["element"];
}
