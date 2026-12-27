import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { IntentScopeHost } from "../../nav";
import type { Direction } from "../../types";

export interface BoardCard {
  readonly key: string;
  readonly label: string;
}

export interface BoardColumn {
  readonly key: string;
  readonly label: string;
  readonly items: readonly BoardCard[];
}

export interface BoardPosition {
  /** The `key` of the column. */
  readonly column: string;
  /** Counted without the moved card. */
  readonly index: number;
}

export interface BoardMoveDetails {
  readonly key: string;
  readonly from: BoardPosition;
  readonly to: BoardPosition;
  /** The `key` of the card it lands in front of, `null` at the end. */
  readonly before: string | null;
}

export type BoardPhase = "lifted" | "moved" | "dropped" | "cancelled";

export interface BoardAnnounceDetails {
  readonly phase: BoardPhase;
  readonly label: string;
  /** The label of the column. */
  readonly column: string;
  /** 1-based. */
  readonly position: number;
  readonly total: number;
}

export interface BoardMachineProps {
  /** In the order the app holds them. */
  readonly columns: readonly BoardColumn[];
  /** Names the handle of a card. */
  readonly moveLabel: (name: string) => string;
  readonly onMove?: ((details: BoardMoveDetails) => void) | undefined;
  /** Announced politely during a move. Without it nothing is announced. */
  readonly announceMove?: ((details: BoardAnnounceDetails) => string) | undefined;
  readonly disabled?: boolean | undefined;
  readonly dir?: Direction | undefined;
  /** The intent bus the gamepad hold pushes its scope onto. `null` disables the pad. */
  readonly intents?: IntentScopeHost | null | undefined;
}

export interface ResolvedBoardMachineProps extends BoardMachineProps {
  readonly disabled: boolean;
  readonly intents: IntentScopeHost | null;
}

export type BoardStep = "up" | "down" | "left" | "right" | "home" | "end";

export interface BoardPoint {
  readonly left: number;
  readonly top: number;
}

export interface BoardMove {
  readonly key: string;
  readonly label: string;
  readonly from: BoardPosition;
  readonly to: BoardPosition;
  readonly before: string | null;
}

export interface BoardPending {
  readonly key: string;
  readonly to: BoardPosition;
  readonly focus: boolean;
  readonly points: ReadonlyMap<string, BoardPoint>;
}

export interface BoardSchema extends MachineSchema {
  state: "idle" | "lifted" | "dragging";
  props: ResolvedBoardMachineProps;
  context: { move: BoardMove | null };
  refs: { pending: BoardPending | null; cancelDrag: VoidFunction | null };
  event:
    | { type: "CARD.LIFT"; key: string }
    | { type: "DRAG.START"; key: string }
    | { type: "CARD.STEP"; step: BoardStep }
    | { type: "DRAG.OVER"; to: BoardPosition }
    | { type: "CARD.DROP"; points?: ReadonlyMap<string, BoardPoint> }
    | { type: "CARD.CANCEL" }
    | { type: "CARD.BLUR" };
  guard: "canLift";
  action: "lift" | "step" | "over" | "drop" | "cancel" | "settle" | "abort" | "reveal";
  effect: "trackDrag" | "captureIntents";
}

export interface BoardTarget {
  readonly column: string;
  /** The `key` of the card the slot sits in front of, `null` at the end. */
  readonly before: string | null;
}

export interface BoardApi<T extends PropTypes = PropTypes> {
  readonly columns: readonly BoardColumn[];
  /** Where the lifted card would land. */
  readonly target: BoardTarget | null;
  getRootProps(): T["element"];
  getColumnProps(options: { readonly key: string }): T["element"];
  getColumnTitleProps(options: { readonly key: string }): T["element"];
  getListProps(): T["element"];
  getCardProps(options: { readonly key: string }): T["element"];
  getHandleProps(options: { readonly key: string }): T["button"];
  getSlotProps(): T["element"];
  getGlyphProps(): T["element"];
}
