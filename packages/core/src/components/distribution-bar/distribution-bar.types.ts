import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { Direction } from "../../types";

export interface DistributionBarSegment {
  readonly key: string;
  readonly label: string;
  /** Negative counts as zero; a non-finite value is missing. */
  readonly value: number;
}

export interface DistributionBarMachineProps {
  /** The chart's accessible name. A chart without one is an accessibility error. */
  readonly label: string;
  /** Replaces the default description, which lists each label, value and share. */
  readonly description?: string | undefined;
  readonly segments: readonly DistributionBarSegment[];
  /** Larger than the sum, it leaves an empty remainder. Smaller, it is ignored. */
  readonly total?: number | undefined;
  readonly locale?: string | undefined;
  readonly formatOptions?: Intl.NumberFormatOptions | undefined;
  readonly dir?: Direction | undefined;
}

export interface ResolvedDistributionBarMachineProps extends DistributionBarMachineProps {
  readonly locale: string;
  readonly formatOptions: Intl.NumberFormatOptions;
}

export interface DistributionBarSchema extends MachineSchema {
  state: "idle";
  props: ResolvedDistributionBarMachineProps;
  context: { dir: Direction };
  event: { type: "DIR.SYNC" };
  action: "syncDir";
  effect: "trackDir";
}

export interface DistributionBarSegmentProps {
  readonly segmentKey: string;
}

export interface DistributionBarApi<T extends PropTypes = PropTypes> {
  /** Empty when there is nothing to describe. */
  readonly description: string;
  /** False for a zero, negative or missing value: render no segment. */
  hasSegment(segmentKey: string): boolean;
  getLabel(segmentKey: string): string;
  /** The formatted value, empty when it is missing. */
  getValueText(segmentKey: string): string;
  getRootProps(): T["element"];
  getTrackProps(): T["svg"];
  getSegmentProps(props: DistributionBarSegmentProps): T["svg"];
  getDescriptionProps(): T["element"];
  getLegendProps(): T["element"];
  getLegendItemProps(props: DistributionBarSegmentProps): T["element"];
  getLegendMarkerProps(props: DistributionBarSegmentProps): T["element"];
  getLegendLabelProps(props: DistributionBarSegmentProps): T["element"];
  getLegendValueProps(props: DistributionBarSegmentProps): T["element"];
}
