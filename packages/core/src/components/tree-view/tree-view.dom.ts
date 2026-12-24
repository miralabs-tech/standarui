import {
  getItemLabel as domItemLabel,
  findItemByValue,
  getItemValue,
  queryItems,
} from "../../collection/dom-collection";
import { contains, query } from "../../dom/query";
import { getPartId } from "../../machine/ids";
import type { Scope } from "../../machine/scope";

export { getItemValue, isItemDisabled } from "../../collection/dom-collection";

const COMPONENT = "tree-view";

const CONTENT_SELECTOR = '[data-part~="tree-view:content"]';
export const ITEM_SELECTOR = '[data-part~="tree-view:item"]';
const ITEM_TEXT_SELECTOR = '[data-part~="tree-view:item-text"]';
const LABEL_SELECTOR = '[data-part~="tree-view:label"]';
const NOTE_SELECTOR = '[data-part~="tree-view:note"]';

export const DEFAULT_PAGE_SIZE = 10;

export function getRootId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "root");
}

export function getLabelId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "label");
}

export function getContentId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "content");
}

export function getItemId(scope: Scope, value: string): string {
  return getPartId(scope, COMPONENT, "item", value);
}

export function getNoteId(scope: Scope, value: string): string {
  return getPartId(scope, COMPONENT, "note", value);
}

export function getRootEl(scope: Scope): HTMLElement | null {
  return scope.getById(getRootId(scope));
}

export function getContentEl(scope: Scope): HTMLElement | null {
  return scope.getById(getContentId(scope));
}

export function hasLabel(scope: Scope): boolean {
  return query(getRootEl(scope), LABEL_SELECTOR) !== null;
}

export function getItemEls(scope: Scope): HTMLElement[] {
  return queryItems(getContentEl(scope), ITEM_SELECTOR, CONTENT_SELECTOR);
}

export function getItemValues(scope: Scope): string[] {
  return getItemEls(scope).map(getItemValue);
}

export function getItemEl(scope: Scope, value: string): HTMLElement | null {
  return findItemByValue(getItemEls(scope), value);
}

export function getItemLabel(item: HTMLElement): string {
  return domItemLabel(item, ITEM_TEXT_SELECTOR);
}

export function getItemLevel(item: HTMLElement): number {
  return Number(item.getAttribute("aria-level") ?? 1);
}

/** Rows are flat: the parent of a row is the nearest previous row of a lower level. */
export function getParentValues(items: readonly HTMLElement[]): Map<string, string | null> {
  const parents = new Map<string, string | null>();
  const path: { value: string; level: number }[] = [];
  for (const item of items) {
    const value = getItemValue(item);
    const level = getItemLevel(item);
    while ((path.at(-1)?.level ?? 0) >= level) path.pop();
    parents.set(value, path.at(-1)?.value ?? null);
    path.push({ value, level });
  }
  return parents;
}

export function ownsFocus(scope: Scope): boolean {
  return contains(getContentEl(scope), scope.getActiveElement());
}

export function getPageSize(scope: Scope): number {
  const viewport = getContentEl(scope)?.clientHeight ?? 0;
  const row = getItemEls(scope)[0]?.getBoundingClientRect().height ?? 0;
  if (viewport <= 0 || row <= 0) return DEFAULT_PAGE_SIZE;
  return Math.max(1, Math.floor(viewport / row));
}

/** Calls back with the text of every note that appeared or changed. */
export function observeNotes(scope: Scope, onText: (text: string) => void): VoidFunction {
  const content = getContentEl(scope);
  const win = content?.ownerDocument.defaultView;
  if (content === null || win === null || win === undefined) return () => {};

  const read = (): Map<string, string> =>
    new Map(
      queryItems(content, NOTE_SELECTOR, CONTENT_SELECTOR).map((note) => [
        note.id,
        (note.textContent ?? "").trim(),
      ]),
    );

  let known = read();
  const observer = new win.MutationObserver(() => {
    const next = read();
    const fresh = [...next].filter(([id, text]) => text !== "" && known.get(id) !== text);
    known = next;
    if (fresh.length > 0) onText(fresh.map(([, text]) => text).join(" "));
  });
  // `characterData`: an adapter rewrites a text node in place.
  observer.observe(content, { childList: true, subtree: true, characterData: true });
  return () => observer.disconnect();
}
