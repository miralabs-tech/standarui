import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { Direction } from "../../types";

export interface ReorderListItem {
  readonly key: string;
  readonly label: string;
}

export interface ReorderListReorderDetails {
  /** The keys in their new order. */
  readonly keys: readonly string[];
  readonly key: string;
  readonly from: number;
  readonly to: number;
}

export interface ReorderListAnnounceDetails {
  readonly label: string;
  /** 1-based. */
  readonly position: number;
  readonly total: number;
}

export interface ReorderListMachineProps {
  /** In the order the app holds them. */
  readonly items: readonly ReorderListItem[];
  /** Names the button that moves an item one place up. */
  readonly moveUpLabel: (name: string) => string;
  /** Names the button that moves an item one place down. */
  readonly moveDownLabel: (name: string) => string;
  readonly onReorder?: ((details: ReorderListReorderDetails) => void) | undefined;
  /** Announced politely after a move. Without it nothing is announced. */
  readonly announceMove?: ((details: ReorderListAnnounceDetails) => string) | undefined;
  readonly disabled?: boolean | undefined;
  readonly dir?: Direction | undefined;
}

export interface ResolvedReorderListMachineProps extends ReorderListMachineProps {
  readonly disabled: boolean;
}

export type ReorderListButton = "moveUp" | "moveDown";

export interface ReorderListPending {
  readonly key: string;
  readonly to: number;
  readonly button: ReorderListButton | null;
  readonly tops: ReadonlyMap<string, number>;
}

export interface ReorderListSchema extends MachineSchema {
  state: "idle";
  props: ResolvedReorderListMachineProps;
  context: Record<never, never>;
  refs: { pending: ReorderListPending | null };
  event: { type: "ITEM.MOVE"; key: string; button: ReorderListButton; focused: boolean };
  action: "move" | "settle";
  effect: "trackDrag";
}

export interface ReorderListApi<T extends PropTypes = PropTypes> {
  readonly items: readonly ReorderListItem[];
  getRootProps(): T["element"];
  getItemProps(options: { readonly key: string }): T["element"];
  getHandleProps(options: { readonly key: string }): T["element"];
  getMoveUpProps(options: { readonly key: string }): T["button"];
  getMoveDownProps(options: { readonly key: string }): T["button"];
  getGlyphProps(): T["element"];
}
