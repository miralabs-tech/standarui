import type { PropTypes } from "../../machine/prop-types";
import type { Direction } from "../../types";

export type StepState = "pending" | "current" | "done" | "failed";

export interface StepsStep {
  readonly key: string;
  readonly label: string;
  readonly state: StepState;
  /** 0 to 1. Shown while the step is current. */
  readonly value?: number | undefined;
}

export interface StepsStateDetails {
  readonly label: string;
  readonly state: StepState;
  readonly position: number;
  readonly total: number;
}

export interface StepsMachineProps {
  readonly dir?: Direction | undefined;
  /** Default `"en-US"`. */
  readonly locale?: string | undefined;
  /** The accessible name of the list. */
  readonly label: string;
  readonly steps: readonly StepsStep[];
  /** The status sentence, such as "Step 2 of 3: Dry run". */
  readonly positionText: (details: StepsStateDetails) => string;
  /** The word for a state. */
  readonly stateText: (state: StepState) => string;
}

export interface StepsItemProps {
  readonly stepKey: string;
}

export interface StepsApi<T extends PropTypes = PropTypes> {
  /** 1-based, of the step the status names; 0 when there is no step. */
  readonly position: number;
  readonly total: number;
  readonly statusText: string;
  getLabel(key: string): string;
  getValueText(key: string): string;
  getStateText(key: string): string;
  getRootProps(): T["element"];
  getStatusProps(): T["element"];
  getListProps(): T["element"];
  getItemProps(props: StepsItemProps): T["element"];
  getMarkerProps(props: StepsItemProps): T["element"];
  getItemLabelProps(props: StepsItemProps): T["element"];
  getItemValueProps(props: StepsItemProps): T["element"];
  getItemStateProps(props: StepsItemProps): T["element"];
}
