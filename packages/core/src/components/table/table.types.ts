import type { TreeAction, TreeRow } from "../../collection/tree";
import type { RovingAction } from "../../focus/roving-focus";
import type { TypeaheadState } from "../../interaction/typeahead";
import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { IntentScopeHost } from "../../nav";
import type { Direction, InputModality } from "../../types";
import type { TableView } from "./table.rows";

export type TableSelectionMode = "none" | "single" | "multiple";

export type TableSortDirection = "ascending" | "descending";

export interface TableSort {
  readonly column: string;
  readonly direction: TableSortDirection;
}

export interface TableItem {
  readonly value: string;
  /** Names the row's checkbox and its expand button, and is what the typeahead searches. */
  readonly label: string;
  readonly disabled?: boolean | undefined;
  /** Makes the row expandable, even when empty. */
  readonly children?: readonly TableItem[] | undefined;
}

export interface TableValueChangeDetails {
  readonly value: readonly string[];
}

export interface TableExpandedChangeDetails {
  readonly expanded: readonly string[];
}

export interface TableSortChangeDetails {
  readonly sort: TableSort | null;
}

export interface TableHighlightChangeDetails {
  readonly value: string | null;
}

export interface TableActionDetails {
  readonly value: string;
}

export interface TableSortTextDetails {
  /** The text of the column header. */
  readonly label: string;
  readonly direction: TableSortDirection;
}

export interface TableMachineProps {
  /** Left unset, the resolved page direction governs. */
  readonly dir?: Direction | undefined;
  /** In the order they are shown: the table never sorts them. */
  readonly items?: readonly TableItem[] | undefined;
  /** The accessible name. */
  readonly label?: string | undefined;
  /** Id of a visible text that names the table. Wins over `label`. */
  readonly labelledBy?: string | undefined;
  /** Default `"none"`. */
  readonly selectionMode?: TableSelectionMode | undefined;
  /**
   * On by default: a click selects the row and a double click runs `onAction`. Off, or
   * without selection, a click runs `onAction`.
   */
  readonly selectOnClick?: boolean | undefined;
  /** The selection follows the focus. Resolved default: on in single mode when a click selects. */
  readonly selectOnHighlight?: boolean | undefined;
  readonly typeahead?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly intents?: IntentScopeHost | null | undefined;

  readonly value?: readonly string[] | undefined;
  readonly defaultValue?: readonly string[] | undefined;
  readonly onValueChange?: ((details: TableValueChangeDetails) => void) | undefined;
  readonly expanded?: readonly string[] | undefined;
  readonly defaultExpanded?: readonly string[] | undefined;
  readonly onExpandedChange?: ((details: TableExpandedChangeDetails) => void) | undefined;
  readonly sort?: TableSort | null | undefined;
  readonly defaultSort?: TableSort | null | undefined;
  /** What the user asked for. Put `items` in that order. */
  readonly onSortChange?: ((details: TableSortChangeDetails) => void) | undefined;
  /** A third press on the same column removes the sort. */
  readonly sortClearable?: boolean | undefined;
  /** What a screen reader hears when the sort changes. In English by default. */
  readonly getSortText?: ((details: TableSortTextDetails | null) => string) | undefined;
  readonly onHighlightChange?: ((details: TableHighlightChangeDetails) => void) | undefined;
  /** Opens a row: Enter, or a click (see `selectOnClick`). Without it, expands the row. */
  readonly onAction?: ((details: TableActionDetails) => void) | undefined;
}

export interface ResolvedTableMachineProps extends TableMachineProps {
  readonly items: readonly TableItem[];
  readonly selectionMode: TableSelectionMode;
  readonly selectOnClick: boolean;
  readonly typeahead: boolean;
  readonly disabled: boolean;
  readonly sortClearable: boolean;
  readonly getSortText: (details: TableSortTextDetails | null) => string;
  readonly intents: IntentScopeHost | null;
}

export interface TableColumnProps {
  readonly column: string;
  readonly sortable?: boolean | undefined;
  /** The direction of the first press. Default `"ascending"`. */
  readonly sortFirst?: TableSortDirection | undefined;
}

export interface TableRowProps {
  /** The `value` of one of the `items`. */
  readonly value: string;
}

export interface TableCellProps {
  readonly column?: string | undefined;
  /** The cell that names its row. */
  readonly header?: boolean | undefined;
}

export interface TableSchema extends MachineSchema {
  state: "idle";
  props: ResolvedTableMachineProps;
  context: {
    value: readonly string[];
    expanded: readonly string[];
    sort: TableSort | null;
    highlightedValue: string | null;
    /** How the focus reached the highlighted row; `null` while a control inside holds it. */
    focusSource: InputModality | null;
  };
  refs: {
    anchor: string | null;
    typeahead: TypeaheadState;
    view: TableView;
    /** The focus is in the body, or was until its row left the page. */
    focused: boolean;
    /** The row to focus as soon as it is rendered. */
    pendingFocus: string | null;
    /** The `tabindex` taken away from the controls of the rows that are not the tab stop. */
    controls: WeakMap<Element, string | null>;
  };
  computed: {
    view: TableView;
    tabStop: string | null;
    clickSelects: boolean;
    followFocus: boolean;
  };
  event:
    | { type: "ROW.CLICK"; value: string; shift: boolean; toggle: boolean }
    | { type: "ROW.DOUBLE_CLICK"; value: string }
    | { type: "ROW.ACTIVATE" }
    | { type: "ROW.FOCUS"; value: string; inside: boolean }
    | { type: "ROW.TOGGLE"; value?: string }
    | { type: "BODY.BLUR" }
    | { type: "HIGHLIGHT.MOVE"; action: RovingAction; extend?: boolean; quiet?: boolean }
    | { type: "HIGHLIGHT.PAGE"; delta: -1 | 1; extend?: boolean }
    | { type: "HIGHLIGHT.SET"; value: string | null }
    | { type: "BRANCH.ACTION"; action: TreeAction }
    | { type: "BRANCH.TOGGLE"; value: string }
    | { type: "EXPANDED.SET"; expanded: readonly string[] }
    | { type: "SELECTION.EXTEND" }
    | { type: "SELECTION.ALL" }
    | { type: "SELECTION.CLEAR" }
    | { type: "VALUE.SET"; value: readonly string[] }
    | { type: "SORT.PRESS"; column: string; first: TableSortDirection }
    | { type: "SORT.SET"; sort: TableSort | null }
    | { type: "TYPEAHEAD.KEY"; key: string }
    | { type: "ROWS.SYNC" };
  action:
    | "clickRow"
    | "openRow"
    | "activateRow"
    | "adoptFocus"
    | "releaseFocus"
    | "moveHighlight"
    | "pageHighlight"
    | "setHighlight"
    | "applyBranchAction"
    | "toggleBranch"
    | "setExpanded"
    | "toggleRow"
    | "extendToRow"
    | "selectAllRows"
    | "clearSelection"
    | "setValue"
    | "pressSort"
    | "setSort"
    | "announceSort"
    | "typeaheadHighlight"
    | "followRows"
    | "settleFocus"
    | "syncControls";
  guard: "isInteractive" | "isSelectable" | "isMultiple" | "isTypeaheadEnabled";
  effect: "trackModality" | "prepareAnnouncer" | "trackRows" | "captureIntents";
}

export interface TableApi<T extends PropTypes = PropTypes> {
  readonly value: readonly string[];
  readonly expanded: readonly string[];
  readonly sort: TableSort | null;
  readonly highlightedValue: string | null;
  readonly selectionMode: TableSelectionMode;
  /** Whether the enabled rows on show are selected. */
  readonly selectionState: "none" | "some" | "all";
  readonly disabled: boolean;
  /** The rows on show: the children of a collapsed row are left out. */
  readonly rows: readonly TreeRow<TableItem>[];
  /** At least one root row can expand. */
  readonly nested: boolean;
  /** The row in the tab order. A body that renders only the rows in view keeps it. */
  readonly tabStop: string | null;
  setValue(value: readonly string[]): void;
  setExpanded(expanded: readonly string[]): void;
  setSort(sort: TableSort | null): void;
  setHighlightedValue(value: string | null): void;
  toggle(value: string): void;
  toggleAll(): void;
  isSelected(value: string): boolean;
  isRowDisabled(value: string): boolean;
  getRowLabel(value: string): string | undefined;

  getRootProps(): T["element"];
  getGridProps(): T["element"];
  getHeaderProps(): T["element"];
  getHeaderRowProps(): T["element"];
  getColumnHeaderProps(props: TableColumnProps): T["element"];
  getSortTriggerProps(props: TableColumnProps): T["button"];
  getSortIndicatorProps(props: TableColumnProps): T["element"];
  getBodyProps(): T["element"];
  getRowProps(props: TableRowProps): T["element"];
  getCellProps(props?: TableCellProps): T["element"];
  getExpandTriggerProps(props: TableRowProps): T["button"];
  getRowCheckboxProps(): T["element"];
  getAllCheckboxProps(): T["element"];
}
