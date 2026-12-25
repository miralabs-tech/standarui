import type { TreeAction } from "../../collection/tree";
import type { RovingAction } from "../../focus/roving-focus";
import type { TypeaheadState } from "../../interaction/typeahead";
import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { IntentScopeHost } from "../../nav";
import type { Direction, InputModality } from "../../types";

export type TreeViewSelectionMode = "single" | "multiple";

export interface TreeViewValueChangeDetails {
  readonly value: readonly string[];
}

export interface TreeViewExpandedChangeDetails {
  readonly expanded: readonly string[];
}

export interface TreeViewHighlightChangeDetails {
  readonly value: string | null;
}

export interface TreeViewActionDetails {
  readonly value: string;
}

export interface TreeViewMachineProps {
  /** Left unset, the resolved page direction governs. */
  readonly dir?: Direction | undefined;
  /** The accessible name when no `label` part is rendered. */
  readonly label?: string | undefined;
  readonly selectionMode?: TreeViewSelectionMode | undefined;
  /** The selection follows the focus. Resolved default: on in single mode, off in multiple. */
  readonly selectOnHighlight?: boolean | undefined;
  readonly typeahead?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly intents?: IntentScopeHost | null | undefined;

  readonly value?: readonly string[] | undefined;
  readonly defaultValue?: readonly string[] | undefined;
  readonly onValueChange?: ((details: TreeViewValueChangeDetails) => void) | undefined;
  readonly expanded?: readonly string[] | undefined;
  readonly defaultExpanded?: readonly string[] | undefined;
  readonly onExpandedChange?: ((details: TreeViewExpandedChangeDetails) => void) | undefined;
  readonly onHighlightChange?: ((details: TreeViewHighlightChangeDetails) => void) | undefined;
  /** Enter or a plain click on a row. */
  readonly onAction?: ((details: TreeViewActionDetails) => void) | undefined;
}

export interface ResolvedTreeViewMachineProps extends TreeViewMachineProps {
  readonly selectionMode: TreeViewSelectionMode;
  readonly typeahead: boolean;
  readonly disabled: boolean;
  readonly intents: IntentScopeHost | null;
}

export interface TreeViewItemProps {
  readonly value: string;
  /** Feeds the typeahead and `data-label`. */
  readonly label?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly level: number;
  readonly position: number;
  readonly size: number;
  /** `undefined` on a leaf. */
  readonly expanded?: boolean | undefined;
  readonly busy?: boolean | undefined;
  /** A note is rendered for this branch. */
  readonly note?: boolean | undefined;
}

export interface TreeViewItemIndicatorProps {
  readonly expanded?: boolean | undefined;
}

export interface TreeViewNoteProps {
  readonly value: string;
  /** The level of the rows the note stands in place of. */
  readonly level: number;
}

export interface TreeViewSchema extends MachineSchema {
  state: "idle";
  props: ResolvedTreeViewMachineProps;
  context: {
    value: readonly string[];
    expanded: readonly string[];
    highlightedValue: string | null;
    focusSource: InputModality | null;
    /** `-1` until the collection has been read. */
    itemCount: number;
    hasLabel: boolean;
    tabbableValue: string | null;
  };
  refs: {
    anchor: string | null;
    typeahead: TypeaheadState;
    orderedValues: readonly string[];
    parents: ReadonlyMap<string, string | null>;
    /** The focus is in the content, or was until its row left the page. */
    focused: boolean;
  };
  computed: {
    multiple: boolean;
    followFocus: boolean;
  };
  event:
    | { type: "ITEM.CLICK"; value: string; shift: boolean; toggle: boolean }
    | { type: "ITEM.ACTIVATE" }
    | { type: "ITEM.FOCUS"; value: string }
    | { type: "CONTENT.BLUR" }
    | { type: "HIGHLIGHT.MOVE"; action: RovingAction; extend?: boolean; quiet?: boolean }
    | { type: "HIGHLIGHT.PAGE"; delta: -1 | 1; extend?: boolean }
    | { type: "HIGHLIGHT.SET"; value: string | null }
    | { type: "BRANCH.ACTION"; action: TreeAction; extend?: boolean; quiet?: boolean }
    | { type: "SIBLINGS.EXPAND" }
    | { type: "EXPANDED.SET"; expanded: readonly string[] }
    | { type: "ITEM.TOGGLE"; value?: string }
    | { type: "SELECTION.SELECT"; value: string }
    | { type: "SELECTION.EXTEND" }
    | { type: "SELECTION.ALL" }
    | { type: "SELECTION.CLEAR" }
    | { type: "VALUE.SET"; value: readonly string[] }
    | { type: "TYPEAHEAD.KEY"; key: string }
    | { type: "ITEMS.SYNC" };
  action:
    | "highlightItem"
    | "adoptFocus"
    | "clearFocusSource"
    | "moveHighlight"
    | "pageHighlight"
    | "setHighlight"
    | "focusHighlighted"
    | "applyClick"
    | "activateItem"
    | "applyBranchAction"
    | "expandSiblings"
    | "setExpanded"
    | "selectItem"
    | "toggleItem"
    | "extendToItem"
    | "selectAllItems"
    | "clearSelection"
    | "setValue"
    | "typeaheadHighlight"
    | "syncItems";
  guard: "isInteractive" | "isMultiple" | "isItemEnabled" | "isTypeaheadEnabled";
  effect: "trackModality" | "trackItems" | "trackScrollEdges" | "trackNotes" | "captureIntents";
}

export interface TreeViewApi<T extends PropTypes = PropTypes> {
  readonly value: readonly string[];
  readonly expanded: readonly string[];
  readonly highlightedValue: string | null;
  readonly selectionMode: TreeViewSelectionMode;
  readonly disabled: boolean;
  readonly empty: boolean;
  setValue(value: readonly string[]): void;
  setExpanded(expanded: readonly string[]): void;
  setHighlightedValue(value: string | null): void;
  select(value: string): void;
  toggle(value: string): void;
  selectAll(): void;
  clearSelection(): void;
  isSelected(value: string): boolean;
  isExpanded(value: string): boolean;

  getRootProps(): T["element"];
  getLabelProps(): T["element"];
  getContentProps(): T["element"];
  getItemProps(props: TreeViewItemProps): T["element"];
  getItemIndicatorProps(props: TreeViewItemIndicatorProps): T["element"];
  getItemTextProps(): T["element"];
  getNoteProps(props: TreeViewNoteProps): T["element"];
}
