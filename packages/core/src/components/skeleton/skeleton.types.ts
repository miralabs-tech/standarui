import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { Direction } from "../../types";

export type SkeletonStatus = "ready" | "pending" | "visible" | "settling";

export type SkeletonShape = "text" | "box" | "circle";

export interface SkeletonVisibleChangeDetails {
  readonly visible: boolean;
}

export interface SkeletonMachineProps {
  readonly loading: boolean;
  /** Milliseconds a load has to last before the placeholder shows. Default 200. */
  readonly delay?: number | undefined;
  /** Milliseconds the placeholder stays once shown. Default 400. */
  readonly minDuration?: number | undefined;
  /** Announced while the placeholder shows. Without it nothing is announced. */
  readonly label?: string | undefined;
  readonly dir?: Direction | undefined;
  readonly onVisibleChange?: ((details: SkeletonVisibleChangeDetails) => void) | undefined;
}

export interface ResolvedSkeletonMachineProps extends SkeletonMachineProps {
  readonly delay: number;
  readonly minDuration: number;
}

export interface SkeletonSchema extends MachineSchema {
  state: SkeletonStatus;
  props: ResolvedSkeletonMachineProps;
  context: { minElapsed: boolean };
  refs: { cancelMinimum: VoidFunction | undefined };
  event:
    | { type: "LOADING.START" }
    | { type: "LOADING.END" }
    | { type: "DELAY.ELAPSED" }
    | { type: "MINIMUM.ELAPSED" };
  action: "armMinimum" | "markElapsed" | "notifyShown" | "notifyHidden";
  guard: "isImmediate" | "isMinimumElapsed";
  effect: "trackMinimum" | "waitDelay";
}

export interface SkeletonBlockOptions {
  /** Default `"text"`. */
  readonly shape?: SkeletonShape | undefined;
}

export interface SkeletonLineOptions {
  readonly index: number;
  readonly lines: number;
}

export interface SkeletonApi<T extends PropTypes = PropTypes> {
  readonly status: SkeletonStatus;
  /** True while `visible` or `settling`. */
  readonly visible: boolean;
  /** True until `ready`. */
  readonly busy: boolean;
  /** Whether the placeholder of the current or last load was ever on screen. */
  readonly placeholderShown: boolean;
  /** The text of the status part: `label` while visible, else empty. */
  readonly announcement: string;
  getRootProps(): T["element"];
  getPlaceholderProps(): T["element"];
  getStatusProps(): T["element"];
  getContentProps(): T["element"];
  getBlockProps(options?: SkeletonBlockOptions): T["element"];
  getLineProps(options: SkeletonLineOptions): T["element"];
}
