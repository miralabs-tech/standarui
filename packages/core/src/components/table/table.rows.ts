/**
 * The rows held as data rather than read from the DOM: a row out of view may not be
 * rendered, and it still has a rank, a parent and a text to search.
 */

import { getTreeRows, type TreeRow } from "../../collection/tree";
import { getNextIndex, getRemovalIndex, type RovingAction } from "../../focus/roving-focus";
import type { TableItem } from "./table.types";

export interface TableView {
  readonly rows: readonly TreeRow<TableItem>[];
  readonly indexes: ReadonlyMap<string, number>;
  /** At least one root row can expand. */
  readonly nested: boolean;
}

interface KnownView {
  readonly expanded: readonly string[];
  readonly view: TableView;
}

const views = new WeakMap<readonly TableItem[], KnownView>();

/** Kept per `items` array: every key and every render asks for it. */
export function getTableView(items: readonly TableItem[], expanded: readonly string[]): TableView {
  const known = views.get(items);
  if (known?.expanded === expanded) return known.view;

  const rows = getTreeRows(items, expanded);
  const view: TableView = {
    rows,
    indexes: new Map(rows.map((row, index) => [row.value, index])),
    nested: items.some((item) => item.children !== undefined),
  };
  views.set(items, { expanded, view });
  return view;
}

export function getRow(view: TableView, value: string | null): TreeRow<TableItem> | null {
  if (value === null) return null;
  return view.rows[view.indexes.get(value) ?? -1] ?? null;
}

export function isRowDisabled(row: TreeRow<TableItem>): boolean {
  return row.node.disabled === true;
}

export function getEnabledValues(view: TableView): string[] {
  return view.rows.filter((row) => !isRowDisabled(row)).map((row) => row.value);
}

function rovingOptions({ rows }: TableView) {
  return {
    count: rows.length,
    loop: false,
    isDisabled: (index: number): boolean => rows[index]?.node.disabled === true,
  };
}

/** `null` when the move leads nowhere. */
export function moveRow(
  view: TableView,
  value: string | null,
  action: RovingAction,
  steps = 1,
): TreeRow<TableItem> | null {
  const options = rovingOptions(view);
  const start = value === null ? -1 : (view.indexes.get(value) ?? -1);
  let index = start;
  for (let step = 0; step < steps; step++) {
    const next = getNextIndex(index, action, options);
    if (next === index) break;
    index = next;
  }
  return index === start ? null : (view.rows[index] ?? null);
}

export function getFirstChild(
  view: TableView,
  parent: TreeRow<TableItem>,
): TreeRow<TableItem> | null {
  const from = (view.indexes.get(parent.value) ?? -1) + 1;
  for (let index = from; index < view.rows.length; index++) {
    const row = view.rows[index];
    if (row === undefined || row.level <= parent.level) return null;
    if (row.parent === parent.value && !isRowDisabled(row)) return row;
  }
  return null;
}

export function getParentRow(
  view: TableView,
  child: TreeRow<TableItem>,
): TreeRow<TableItem> | null {
  for (let row = getRow(view, child.parent); row !== null; row = getRow(view, row.parent)) {
    if (!isRowDisabled(row)) return row;
  }
  return null;
}

/**
 * Where the focus goes when `value` left the rows: the ancestor that collapsed over it,
 * else the row that took its place.
 */
export function getRescueRow(
  previous: TableView,
  next: TableView,
  value: string,
): TreeRow<TableItem> | null {
  let collapsed = false;
  let lost = getRow(previous, value);
  while (lost !== null) {
    const row = getRow(next, lost.parent);
    collapsed ||= row?.expanded === false;
    if (row !== null && !collapsed) break;
    if (row !== null && !isRowDisabled(row)) return row;
    lost = getRow(previous, lost.parent);
  }

  if (next.rows.length === 0) return null;
  const index = Math.min(previous.indexes.get(value) ?? 0, next.rows.length - 1);
  const options = rovingOptions(next);
  const at = options.isDisabled(index) ? getRemovalIndex(index, options) : index;
  return next.rows[at] ?? null;
}

/** The one row in the tab order: where the focus was, else a selected row, else the first. */
export function getTabStop(
  view: TableView,
  highlighted: string | null,
  selected: ReadonlySet<string>,
): string | null {
  const current = getRow(view, highlighted);
  if (current !== null && !isRowDisabled(current)) return current.value;

  let first: string | null = null;
  for (const row of view.rows) {
    if (isRowDisabled(row)) continue;
    if (selected.size === 0 || selected.has(row.value)) return row.value;
    first ??= row.value;
  }
  return first;
}
