import { getPartId } from "../../machine/ids";
import type { Scope } from "../../machine/scope";
import type { SwipeActionsSide } from "./swipe-actions.types";

const COMPONENT = "swipe-actions";

export function getRootId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "root");
}

export function getGroupId(scope: Scope, side: SwipeActionsSide): string {
  return getPartId(scope, COMPONENT, `group-${side}`);
}

export function getTriggerId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "trigger");
}

export function getRootEl(scope: Scope): HTMLElement | null {
  return scope.getById(getRootId(scope));
}

export function getGroupEl(scope: Scope, side: SwipeActionsSide): HTMLElement | null {
  return scope.getById(getGroupId(scope, side));
}

export function getTriggerEl(scope: Scope): HTMLElement | null {
  return scope.getById(getTriggerId(scope));
}
