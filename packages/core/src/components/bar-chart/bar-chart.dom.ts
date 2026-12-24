import { getPartId } from "../../machine/ids";
import type { Scope } from "../../machine/scope";
import type { BarChartBarRef } from "./bar-chart.types";

const COMPONENT = "bar-chart";

export function getRootId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "root");
}

export function getDescriptionId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "description");
}

export function getTooltipId(scope: Scope): string {
  return getPartId(scope, COMPONENT, "tooltip");
}

export function getBarId(scope: Scope, bar: BarChartBarRef): string {
  return getPartId(scope, COMPONENT, "bar", `${bar.index}-${bar.series}`);
}

export function getRootEl(scope: Scope): HTMLElement | null {
  return scope.getById(getRootId(scope));
}

export function getTooltipEl(scope: Scope): HTMLElement | null {
  return scope.getById(getTooltipId(scope));
}

export function getBarEl(scope: Scope, bar: BarChartBarRef): HTMLElement | null {
  return scope.getById(getBarId(scope, bar));
}
