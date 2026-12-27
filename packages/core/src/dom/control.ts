import { contains } from "./query";

const CONTROL_SELECTOR =
  "a, button, input, select, textarea, label, summary, [contenteditable], [tabindex]";

/** The event reached the row or plain content of a cell, not a control. */
export function isPlainTarget(target: Element, row: Element): boolean {
  return contains(row, target) && target.closest(CONTROL_SELECTOR) === row;
}
