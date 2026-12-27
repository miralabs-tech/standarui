import { getTreeKeyAction } from "../../collection/tree";
import { ariaAttr, boolAttr, dataAttr } from "../../dom/attrs";
import { isPlainTarget } from "../../dom/control";
import { isComposingEvent, isModifiedEvent } from "../../dom/event";
import { contains } from "../../dom/query";
import { resolveDir } from "../../dom/text-dir";
import { getRovingKeyAction } from "../../focus/roving-focus";
import { isTypeaheadKey } from "../../interaction/typeahead";
import type { HTMLProps, NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { isFocusVisibleModality } from "../../nav";
import { parts } from "./table.anatomy";
import {
  getBodyEl,
  getBodyId,
  getGridId,
  getRootId,
  getRowId,
  isRowEl,
  ownsArrowKeys,
} from "./table.dom";
import { getEnabledValues, getRow, isRowDisabled } from "./table.rows";
import type {
  TableApi,
  TableCellProps,
  TableColumnProps,
  TableRowProps,
  TableSchema,
} from "./table.types";

/** Header row included: `aria-rowindex` starts at 1 on the column headers. */
const FIRST_ROW_INDEX = 2;

export function connect<T extends PropTypes>(
  service: Service<TableSchema>,
  normalize: NormalizeProps<T>,
): TableApi<T> {
  const { context, computed, prop, send, scope } = service;

  const value = context.get("value");
  const selected = new Set(value);
  const expanded = context.get("expanded");
  const sort = context.get("sort");
  const highlightedValue = context.get("highlightedValue");
  const view = computed("view");
  const tabStop = computed("tabStop");
  const disabled = prop("disabled");
  const dir = prop("dir");
  const selectionMode = prop("selectionMode");
  const selectable = selectionMode !== "none";
  const focusSource = context.get("focusSource");
  const focusVisible = focusSource !== null && isFocusVisibleModality(focusSource);

  const isDisabled = (item: string): boolean => {
    const row = getRow(view, item);
    return disabled || row === null || isRowDisabled(row);
  };

  function getSelectionState(): "none" | "some" | "all" {
    if (selected.size === 0) return "none";
    const enabled = getEnabledValues(view);
    const count = enabled.filter((entry) => selected.has(entry)).length;
    if (count === 0) return "none";
    return count === enabled.length ? "all" : "some";
  }
  const selectionState = getSelectionState();

  function onControlKeyDown(event: KeyboardEvent, target: Element): void {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (ownsArrowKeys(target)) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      send({ type: "HIGHLIGHT.MOVE", action: event.key === "ArrowDown" ? "next" : "prev" });
      return;
    }
    const branch = getTreeKeyAction(event.key, resolveDir(dir, getBodyEl(scope)));
    if (branch === null) return;
    event.preventDefault();
    send({ type: "BRANCH.ACTION", action: branch });
  }

  function onBodyKeyDown(event: KeyboardEvent): void {
    if (isComposingEvent(event) || event.defaultPrevented || event.key === "Tab") return;
    const target = event.target as Element;
    // A surface opened from a row is portalled, and React bubbles its keys up to here.
    if (!contains(event.currentTarget as Element, target)) return;
    if (!isRowEl(target)) {
      onControlKeyDown(event, target);
      return;
    }

    const { key } = event;
    const mod = event.ctrlKey || event.metaKey;

    if (key === " ") {
      event.preventDefault();
      return;
    }

    if (key === "Enter") {
      if (mod || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (!event.repeat && target.getAttribute("aria-disabled") !== "true") {
        send({ type: "ROW.ACTIVATE" });
      }
      return;
    }

    if (mod && (key === "a" || key === "A")) {
      if (selectionMode !== "multiple" || disabled) return;
      event.preventDefault();
      send({ type: "SELECTION.ALL" });
      return;
    }

    if (key === "PageUp" || key === "PageDown") {
      event.preventDefault();
      send({
        type: "HIGHLIGHT.PAGE",
        delta: key === "PageDown" ? 1 : -1,
        extend: event.shiftKey,
      });
      return;
    }

    const action = getRovingKeyAction(key, { orientation: "vertical" });
    if (action !== null) {
      event.preventDefault();
      send({
        type: "HIGHLIGHT.MOVE",
        action,
        extend: event.shiftKey,
        quiet: mod && !event.shiftKey,
      });
      return;
    }

    // Alt+arrow stays the browser's history navigation.
    if (mod || event.altKey) return;

    const branch = getTreeKeyAction(key, resolveDir(dir, getBodyEl(scope)));
    if (branch !== null) {
      if (event.shiftKey) return;
      event.preventDefault();
      send({ type: "BRANCH.ACTION", action: branch });
      return;
    }

    if (prop("typeahead") && isTypeaheadKey(key)) {
      event.preventDefault();
      send({ type: "TYPEAHEAD.KEY", key });
    }
  }

  function onBodyKeyUp(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.key !== " " || event.altKey) return;
    const target = event.target as Element;
    if (!isRowEl(target) || target.getAttribute("aria-disabled") === "true") return;
    event.preventDefault();
    send(event.shiftKey ? { type: "SELECTION.EXTEND" } : { type: "ROW.TOGGLE" });
  }

  function rowProps({ value: item }: TableRowProps): HTMLProps {
    const row = getRow(view, item);
    const index = view.indexes.get(item);
    const rowDisabled = isDisabled(item);
    const rowSelected = selected.has(item);
    const highlighted = !rowDisabled && highlightedValue === item;
    const branch = row?.expanded !== undefined;

    const isOwnClick = (event: MouseEvent): boolean =>
      !event.defaultPrevented &&
      !rowDisabled &&
      isPlainTarget(event.target as Element, event.currentTarget as Element);

    return {
      id: getRowId(scope, item),
      role: "row",
      tabIndex: item === tabStop ? 0 : -1,
      "aria-rowindex": index === undefined ? undefined : index + FIRST_ROW_INDEX,
      "aria-level": view.nested ? row?.level : undefined,
      "aria-posinset": view.nested ? row?.position : undefined,
      "aria-setsize": view.nested ? row?.size : undefined,
      "aria-expanded": branch ? boolAttr(row?.expanded) : undefined,
      "aria-selected": selectable ? boolAttr(rowSelected) : undefined,
      "aria-disabled": ariaAttr(rowDisabled),
      "data-value": item,
      "data-state": selectable ? (rowSelected ? "selected" : "unselected") : undefined,
      "data-branch": dataAttr(branch),
      "data-expanded": dataAttr(row?.expanded),
      "data-level": view.nested && row !== null ? String(row.level) : undefined,
      "data-highlighted": dataAttr(highlighted),
      "data-disabled": dataAttr(rowDisabled),
      "data-focus-visible": dataAttr(highlighted && focusVisible),
      "data-focus-source": highlighted ? (focusSource ?? undefined) : undefined,
      style: { "--sui-table-level": String(row?.level ?? 1) },
      onClick(event) {
        if (!isOwnClick(event)) return;
        send({
          type: "ROW.CLICK",
          value: item,
          shift: event.shiftKey,
          toggle: event.ctrlKey || event.metaKey,
        });
      },
      onDoubleClick(event) {
        if (!isOwnClick(event) || isModifiedEvent(event)) return;
        send({ type: "ROW.DOUBLE_CLICK", value: item });
      },
      onFocusIn(event) {
        const target = event.target as Element;
        const own = event.currentTarget as Element;
        if (event.defaultPrevented || !contains(own, target)) return;
        send({ type: "ROW.FOCUS", value: item, inside: target !== own });
      },
    };
  }

  const sortOf = (column: TableColumnProps) =>
    sort?.column === column.column ? sort.direction : undefined;

  return {
    value,
    expanded,
    sort,
    highlightedValue,
    selectionMode,
    selectionState,
    disabled,
    rows: view.rows,
    nested: view.nested,
    tabStop,
    isSelected: (item: string): boolean => selected.has(item),
    isRowDisabled: isDisabled,
    getRowLabel: (item: string): string | undefined => getRow(view, item)?.node.label,

    setValue(next: readonly string[]): void {
      send({ type: "VALUE.SET", value: next });
    },

    setExpanded(next: readonly string[]): void {
      send({ type: "EXPANDED.SET", expanded: next });
    },

    setSort(next): void {
      send({ type: "SORT.SET", sort: next });
    },

    setHighlightedValue(next: string | null): void {
      send({ type: "HIGHLIGHT.SET", value: next });
    },

    toggle(next: string): void {
      send({ type: "ROW.TOGGLE", value: next });
    },

    toggleAll(): void {
      send({ type: selectionState === "all" ? "SELECTION.CLEAR" : "SELECTION.ALL" });
    },

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        id: getRootId(scope),
        dir,
        "data-disabled": dataAttr(disabled),
      }),

    // The roles are written on every element: a stylesheet that lays the rows out as
    // grids, which a windowed body needs, takes the native ones away.
    getGridProps: (): T["element"] =>
      normalize.element({
        ...parts.grid.attrs,
        id: getGridId(scope),
        role: view.nested ? "treegrid" : "grid",
        "aria-label": prop("labelledBy") === undefined ? prop("label") : undefined,
        "aria-labelledby": prop("labelledBy"),
        "aria-rowcount": view.rows.length + 1,
        "aria-multiselectable": ariaAttr(selectionMode === "multiple"),
        "aria-disabled": ariaAttr(disabled),
        "data-nested": dataAttr(view.nested),
        "data-disabled": dataAttr(disabled),
      }),

    getHeaderProps: (): T["element"] =>
      normalize.element({ ...parts.header.attrs, role: "rowgroup" }),

    getHeaderRowProps: (): T["element"] =>
      normalize.element({ ...parts.headerRow.attrs, role: "row", "aria-rowindex": 1 }),

    getColumnHeaderProps: (column: TableColumnProps): T["element"] =>
      normalize.element({
        ...parts.columnHeader.attrs,
        role: "columnheader",
        "aria-sort": column.sortable === true ? (sortOf(column) ?? "none") : undefined,
        "data-column": column.column,
        "data-sort": sortOf(column),
      }),

    getSortTriggerProps: (column: TableColumnProps): T["button"] =>
      normalize.button({
        ...parts.sortTrigger.attrs,
        type: "button",
        disabled,
        "data-sort": sortOf(column),
        onClick(event) {
          if (event.defaultPrevented) return;
          send({
            type: "SORT.PRESS",
            column: column.column,
            first: column.sortFirst ?? "ascending",
          });
        },
      }),

    getSortIndicatorProps: (column: TableColumnProps): T["element"] =>
      normalize.element({
        ...parts.sortIndicator.attrs,
        "aria-hidden": ariaAttr(true),
        "data-sort": sortOf(column),
      }),

    getBodyProps: (): T["element"] =>
      normalize.element({
        ...parts.body.attrs,
        id: getBodyId(scope),
        role: "rowgroup",
        "data-snav": "container",
        "data-snav-enter": "tabbable",
        onKeyDown: onBodyKeyDown,
        onKeyUp: onBodyKeyUp,
        onFocusOut(event) {
          if (event.defaultPrevented) return;
          const next = event.relatedTarget as Element | null;
          if (contains(event.currentTarget as Element | null, next)) return;
          send({ type: "BODY.BLUR" });
        },
      }),

    getRowProps: (row: TableRowProps): T["element"] =>
      normalize.element({ ...parts.row.attrs, ...rowProps(row) }),

    getCellProps: (cell: TableCellProps = {}): T["element"] =>
      normalize.element({
        ...parts.cell.attrs,
        role: cell.header === true ? "rowheader" : "gridcell",
        "data-column": cell.column,
        // The machine walks the controls of a row: the spatial engine only sees rows.
        "data-snav-ignore": "",
      }),

    getExpandTriggerProps: ({ value: item }: TableRowProps): T["button"] => {
      const row = getRow(view, item);
      const branch = row?.expanded !== undefined;
      return normalize.button({
        ...parts.expandTrigger.attrs,
        type: "button",
        // The left and right arrows do the same from the row.
        tabIndex: -1,
        disabled: !branch || isDisabled(item),
        "aria-hidden": ariaAttr(!branch),
        "aria-label": branch ? row?.node.label : undefined,
        "aria-expanded": branch ? boolAttr(row?.expanded) : undefined,
        "data-branch": dataAttr(branch),
        "data-expanded": dataAttr(row?.expanded),
        onClick(event) {
          if (event.defaultPrevented) return;
          send({ type: "BRANCH.TOGGLE", value: item });
        },
      });
    },

    getRowCheckboxProps: (): T["element"] => normalize.element({ ...parts.rowCheckbox.attrs }),

    getAllCheckboxProps: (): T["element"] => normalize.element({ ...parts.allCheckbox.attrs }),
  };
}
