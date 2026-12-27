import { queryAll } from "../../dom/query";
import { getPartId } from "../../machine/ids";
import type { Scope } from "../../machine/scope";

const COMPONENT = "board";

export function getRootId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "root");
}

export function getColumnTitleId(scope: Scope, index: number): string {
  return getPartId(scope, COMPONENT, "column-title", String(index));
}

export function getRootEl(scope: Scope): HTMLElement | null {
  return scope.getById(getRootId(scope));
}

export function getColumnEls(root: HTMLElement): HTMLElement[] {
  return queryAll<HTMLElement>(root, `[data-board-column="${root.id}"]`);
}

export function getCardEls(root: HTMLElement): HTMLElement[] {
  return queryAll<HTMLElement>(root, `[data-board="${root.id}"]`);
}

export function getCardEl(root: HTMLElement, key: string): HTMLElement | undefined {
  return getCardEls(root).find((node) => node.dataset.key === key);
}

export function getHandleEl(card: HTMLElement): HTMLElement | null {
  return card.querySelector('[data-part~="board:handle"]');
}

export function getSlotEl(root: HTMLElement): HTMLElement | null {
  return root.querySelector(`[data-board-slot="${root.id}"]`);
}
