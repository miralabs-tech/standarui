import { getPartId, toIdKey } from "../../machine/ids";
import type { Scope } from "../../machine/scope";

const COMPONENT = "command-palette";

export function getControlId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "control");
}

export function getListId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "list");
}

export function getItemId(scope: Scope, value: string): string {
  return getPartId(scope, COMPONENT, "item", toIdKey(value));
}

export function getItemGroupLabelId(scope: Scope, id: string): string {
  return getPartId(scope, COMPONENT, "itemGroupLabel", toIdKey(id));
}

export function getControlEl(scope: Scope): HTMLInputElement | null {
  return scope.getById<HTMLInputElement>(getControlId(scope));
}

export function getListEl(scope: Scope): HTMLElement | null {
  return scope.getById(getListId(scope));
}

export function getItemEl(scope: Scope, value: string): HTMLElement | null {
  return scope.getById(getItemId(scope, value));
}
