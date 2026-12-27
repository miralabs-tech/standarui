import { getPartId } from "../../machine/ids";
import type { Scope } from "../../machine/scope";

const COMPONENT = "editable";

export function getRootId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "root");
}

export function getTriggerId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "trigger");
}

export function getTextId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "text");
}

export function getControlId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "control");
}

export function getTriggerEl(scope: Scope): HTMLButtonElement | null {
  return scope.getById<HTMLButtonElement>(getTriggerId(scope));
}

export function getControlEl(scope: Scope): HTMLInputElement | null {
  return scope.getById<HTMLInputElement>(getControlId(scope));
}
