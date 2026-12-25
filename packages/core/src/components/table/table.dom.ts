import { contains, query, queryAll } from "../../dom/query";
import { getPartId } from "../../machine/ids";
import type { Scope } from "../../machine/scope";
import { FOCUSABLE_SELECTOR, isTextEntryTarget } from "../../nav";

const COMPONENT = "table";

const ROOT_SELECTOR = '[data-part~="table:root"]';
const HEADER_SELECTOR = '[data-part~="table:header"]';
const COLUMN_HEADER_SELECTOR = '[data-part~="table:column-header"]';
export const ROW_SELECTOR = '[data-part~="table:row"]';
const CONTROL_SELECTOR =
  "a, button, input, select, textarea, label, summary, [contenteditable], [tabindex]";
const ARROW_KEY_SELECTOR =
  'select, input:not([type="checkbox"], [type="button"], [type="submit"], [type="reset"])';

export const DEFAULT_PAGE_SIZE = 10;

export function getRootId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "root");
}

export function getGridId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "grid");
}

export function getBodyId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "body");
}

export function getRowId(scope: Scope, value: string): string {
  return getPartId(scope, COMPONENT, "row", value);
}

export function getRootEl(scope: Scope): HTMLElement | null {
  return scope.getById(getRootId(scope));
}

export function getBodyEl(scope: Scope): HTMLElement | null {
  return scope.getById(getBodyId(scope));
}

export function getRowEl(scope: Scope, value: string): HTMLElement | null {
  return scope.getById(getRowId(scope, value));
}

export function ownsFocus(scope: Scope): boolean {
  return contains(getBodyEl(scope), scope.getActiveElement());
}

export function isRowEl(target: Element): boolean {
  return target.matches(ROW_SELECTOR);
}

/** The event reached the row or plain content of a cell, not a control. */
export function isPlainTarget(target: Element, row: Element): boolean {
  return contains(row, target) && target.closest(CONTROL_SELECTOR) === row;
}

export function ownsArrowKeys(target: Element): boolean {
  return isTextEntryTarget(target) || target.matches(ARROW_KEY_SELECTOR);
}

export function getColumnLabel(scope: Scope, column: string): string {
  const root = getRootEl(scope);
  const header = queryAll(root, COLUMN_HEADER_SELECTOR).find(
    (node) => node.dataset.column === column && node.closest(ROOT_SELECTOR) === root,
  );
  return (
    header?.getAttribute("aria-label") ||
    query(header ?? null, "[aria-label]")?.getAttribute("aria-label") ||
    header?.textContent?.trim() ||
    column
  );
}

/** How many rows one PageDown moves. */
export function getPageSize(scope: Scope): number {
  const root = getRootEl(scope);
  const row = query(getBodyEl(scope), ROW_SELECTOR)?.getBoundingClientRect().height ?? 0;
  if (root === null || row <= 0) return DEFAULT_PAGE_SIZE;
  const header = query(root, HEADER_SELECTOR)?.getBoundingClientRect().height ?? 0;
  const viewport = Math.min(root.clientHeight, scope.getWin().innerHeight) - header;
  if (viewport <= 0) return DEFAULT_PAGE_SIZE;
  return Math.max(1, Math.floor(viewport / row) - 1);
}

/** Only the controls of the current row are in the tab order. */
export function setControlsTabbable(
  scope: Scope,
  tabStop: string | null,
  saved: WeakMap<Element, string | null>,
): void {
  for (const control of queryAll(getBodyEl(scope), FOCUSABLE_SELECTOR)) {
    if (isRowEl(control)) continue;
    const row = control.closest<HTMLElement>(ROW_SELECTOR);
    if (row === null) continue;
    if (row.dataset.value === tabStop) {
      if (!saved.has(control)) continue;
      const original = saved.get(control) ?? null;
      if (original === null) control.removeAttribute("tabindex");
      else control.setAttribute("tabindex", original);
      saved.delete(control);
    } else if (control.tabIndex >= 0) {
      saved.set(control, control.getAttribute("tabindex"));
      control.setAttribute("tabindex", "-1");
    }
  }
}
