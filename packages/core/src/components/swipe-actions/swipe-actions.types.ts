import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { Direction } from "../../types";

/** Logical: `start` actions are uncovered by a swipe toward the inline end. */
export type SwipeActionsSide = "start" | "end";

export interface SwipeAction {
  readonly key: string;
  readonly label: string;
  readonly side: SwipeActionsSide;
  readonly destructive?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly onSelect?: (() => void) | undefined;
}

export interface SwipeActionsOpenChangeDetails {
  readonly open: boolean;
  readonly side: SwipeActionsSide | null;
}

export interface SwipeActionsMachineProps {
  readonly actions: readonly SwipeAction[];
  /** Names the button that opens the same actions as a menu. */
  readonly menuLabel: string;
  readonly disabled?: boolean | undefined;
  readonly dir?: Direction | undefined;
  readonly onOpenChange?: ((details: SwipeActionsOpenChangeDetails) => void) | undefined;
}

export interface ResolvedSwipeActionsMachineProps extends SwipeActionsMachineProps {
  readonly disabled: boolean;
}

export interface SwipeActionsSchema extends MachineSchema {
  state: "closed" | "open";
  props: ResolvedSwipeActionsMachineProps;
  context: { side: SwipeActionsSide | null; dragSide: SwipeActionsSide | null };
  event:
    | { type: "SIDE.OPEN"; side: SwipeActionsSide }
    | { type: "SIDE.CLOSE" }
    | { type: "DRAG.SIDE"; side: SwipeActionsSide | null }
    | { type: "ACTION.SELECT"; key: string };
  action:
    | "setSide"
    | "clearSide"
    | "setDragSide"
    | "notifyOpen"
    | "notifyClose"
    | "rest"
    | "rescueFocus"
    | "select"
    | "announceOpen";
  guard: "isSameSide";
  effect: "trackSwipe" | "trackDismiss" | "trackScroll" | "trackOthers";
}

export interface SwipeActionsApi<T extends PropTypes = PropTypes> {
  readonly open: boolean;
  /** The side on screen, open or being dragged. */
  readonly side: SwipeActionsSide | null;
  readonly actions: readonly SwipeAction[];
  readonly menuLabel: string;
  openSide(side: SwipeActionsSide): void;
  close(): void;
  select(key: string): void;
  getRootProps(): T["element"];
  getContentProps(): T["element"];
  getGroupProps(options: { readonly side: SwipeActionsSide }): T["element"];
  getActionProps(options: { readonly key: string }): T["button"];
  getTriggerProps(): T["button"];
}
