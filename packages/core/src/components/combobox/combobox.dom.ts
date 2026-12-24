import { getPartId } from "../../machine/ids";
import type { Scope } from "../../machine/scope";

const COMPONENT = "combobox";

export function getRootId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "root");
}

export function getControlId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "control");
}

export function getHiddenInputId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "hiddenInput");
}

export function getPositionerId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "positioner");
}

export function getContentId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "content");
}

export function getListId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "list");
}

/** An id with a space in it is two references to whoever reads it from an ARIA attribute. */
function toIdKey(key: string): string {
  return key.replace(/[%\s]/g, (char) => `%${char.charCodeAt(0).toString(16)}`);
}

export function getItemId(scope: Scope, value: string): string {
  return getPartId(scope, COMPONENT, "item", toIdKey(value));
}

export function getItemGroupLabelId(scope: Scope, id: string): string {
  return getPartId(scope, COMPONENT, "itemGroupLabel", toIdKey(id));
}

export function getRootEl(scope: Scope): HTMLElement | null {
  return scope.getById(getRootId(scope));
}

export function getControlEl(scope: Scope): HTMLInputElement | null {
  return scope.getById<HTMLInputElement>(getControlId(scope));
}

export function getHiddenInputEl(scope: Scope): HTMLInputElement | null {
  return scope.getById<HTMLInputElement>(getHiddenInputId(scope));
}

export function getPositionerEl(scope: Scope): HTMLElement | null {
  return scope.getById(getPositionerId(scope));
}

export function getContentEl(scope: Scope): HTMLElement | null {
  return scope.getById(getContentId(scope));
}

export function getListEl(scope: Scope): HTMLElement | null {
  return scope.getById(getListId(scope));
}

export function getItemEl(scope: Scope, value: string): HTMLElement | null {
  return scope.getById(getItemId(scope, value));
}
