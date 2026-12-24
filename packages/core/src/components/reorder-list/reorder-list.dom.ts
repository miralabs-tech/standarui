import { queryAll } from "../../dom/query";
import { getPartId } from "../../machine/ids";
import type { Scope } from "../../machine/scope";

const COMPONENT = "reorder-list";

export function getRootId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "root");
}

export function getRootEl(scope: Scope): HTMLElement | null {
  return scope.getById(getRootId(scope));
}

export function getItemEls(root: HTMLElement): HTMLElement[] {
  return queryAll<HTMLElement>(root, `[data-reorder-list="${root.id}"]`);
}
