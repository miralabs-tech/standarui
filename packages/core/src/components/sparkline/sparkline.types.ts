import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { Direction } from "../../types";

export type SparklineVariant = "bars" | "line";

export interface SparklineMachineProps {
  /** The chart's accessible name. A chart without one is an accessibility error. */
  readonly label: string;
  /** Replaces the default description, which lists the values. */
  readonly description?: string | undefined;
  /** `null` and non-finite values are gaps. */
  readonly values: readonly (number | null)[];
  /** Defaults to `bars`. */
  readonly variant?: SparklineVariant | undefined;
  /** Defaults to 0, or the smallest value when it is negative. */
  readonly min?: number | undefined;
  /** Defaults to the largest value, or 0 when every value is negative. */
  readonly max?: number | undefined;
  /**
   * The space between bars as a fraction of the step, 0.4 by default. A bar of a
   * non-zero value is never shorter than 2% of the box, whatever the scale says.
   */
  readonly gap?: number | undefined;
  readonly locale?: string | undefined;
  readonly formatOptions?: Intl.NumberFormatOptions | undefined;
  readonly dir?: Direction | undefined;
}

export interface ResolvedSparklineMachineProps extends SparklineMachineProps {
  readonly variant: SparklineVariant;
  readonly gap: number;
  readonly locale: string;
  readonly formatOptions: Intl.NumberFormatOptions;
}

export interface SparklineSchema extends MachineSchema {
  state: "idle";
  props: ResolvedSparklineMachineProps;
  context: { dir: Direction };
  event: { type: "DIR.SYNC" };
  action: "syncDir";
  effect: "trackDir";
}

export interface SparklineBarProps {
  /** The position in `values`. */
  readonly index: number;
}

export interface SparklineApi<T extends PropTypes = PropTypes> {
  readonly variant: SparklineVariant;
  /** Empty when there is nothing to describe. */
  readonly description: string;
  /** False for a gap: render no bar. */
  hasBar(index: number): boolean;
  getRootProps(): T["svg"];
  getBarProps(props: SparklineBarProps): T["svg"];
  /** The stretched box the line is drawn in. */
  getLineViewportProps(): T["svg"];
  getLineProps(): T["path"];
  getDescriptionProps(): T["element"];
}
