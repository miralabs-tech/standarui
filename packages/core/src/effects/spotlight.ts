import { addDomEvent } from "../dom/event";
import { resolveEnvironment } from "../environment/environment";
import type { Effect } from "../types";

export interface SpotlightAttributes {
  readonly "data-spotlight": "pointer" | "focus" | "idle";
}

export interface SpotlightCssVars {
  // --- written ---
  "--sui-spotlight-x": "<length>";
  "--sui-spotlight-y": "<length>";
}

export const spotlight: Effect = (node) => {
  if (!node?.ownerDocument.defaultView) return undefined;
  const doc = node.ownerDocument;

  const state = (value: "pointer" | "focus" | "idle"): void => {
    node.setAttribute("data-spotlight", value);
  };
  const point = (value: "pointer" | "focus", clientX: number, clientY: number): void => {
    if (resolveEnvironment(node).reducedMotion) {
      state("idle");
      return;
    }
    const box = node.getBoundingClientRect();
    node.style.setProperty("--sui-spotlight-x", `${(clientX - box.left).toFixed(2)}px`);
    node.style.setProperty("--sui-spotlight-y", `${(clientY - box.top).toFixed(2)}px`);
    state(value);
  };
  const aim = (target: Element | null): boolean => {
    if (!target || !node.contains(target) || !target.matches(":focus-visible")) return false;
    const box = target.getBoundingClientRect();
    point("focus", box.left + box.width / 2, box.top + box.height / 2);
    return true;
  };

  state("idle");
  aim(doc.activeElement);
  const disposers = [
    addDomEvent(node, "pointermove", (event) => point("pointer", event.clientX, event.clientY)),
    addDomEvent(node, "pointerleave", () => {
      if (!aim(doc.activeElement)) state("idle");
    }),
    addDomEvent(node, "focusin", (event) => {
      aim(event.target as Element);
    }),
    addDomEvent(node, "focusout", (event) => {
      if (node.contains(event.relatedTarget as Node | null)) return;
      if (node.getAttribute("data-spotlight") === "focus") state("idle");
    }),
  ];
  return () => {
    for (const dispose of disposers) dispose();
    node.removeAttribute("data-spotlight");
    node.style.removeProperty("--sui-spotlight-x");
    node.style.removeProperty("--sui-spotlight-y");
  };
};
