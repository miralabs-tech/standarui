import type { Scope } from "../machine/scope";
import { query } from "./query";

export function findTriggerEl(
  scope: Scope,
  part: string,
  triggerId: string,
  contentId: string,
  relation: "aria-controls" | "aria-describedby" | "data-controls" = "aria-controls",
): HTMLElement | null {
  const byId = scope.getById(triggerId);
  if (byId !== null) return byId;
  const value = contentId.replace(/["\\]/g, "\\$&");
  return query(scope.getRootNode(), `[data-part~="${part}"][${relation}~="${value}"]`);
}
