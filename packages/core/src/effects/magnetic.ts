import { addDomEvent } from "../dom/event";
import { resolveEnvironment } from "../environment/environment";
import type { Effect } from "../types";

export interface MagneticOptions {
  /** Share of the pointer's distance from the centre that the element covers. Defaults to 0.3. */
  readonly strength?: number | undefined;
  /** Furthest the element goes on either axis, in px. Defaults to 12. */
  readonly max?: number | undefined;
}

export interface MagneticAttributes {
  readonly "data-magnetic": "active" | "idle";
}

export interface MagneticCssVars {
  // --- written ---
  "--sui-magnetic-x": "<length>";
  "--sui-magnetic-y": "<length>";
}

const DISABLED = ':disabled, [aria-disabled="true"], [data-disabled]';

function pixels(value: string | undefined): number {
  return value?.endsWith("px") ? Number.parseFloat(value) : 0;
}

export function createMagnetic(options: MagneticOptions = {}): Effect {
  const strength = options.strength ?? 0.3;
  const max = options.max ?? 12;
  const reach = (distance: number): number => Math.max(-max, Math.min(max, distance * strength));

  return (node) => {
    const win = node?.ownerDocument.defaultView;
    if (!node || !win) return undefined;

    const write = (state: "active" | "idle", x: number, y: number): void => {
      node.setAttribute("data-magnetic", state);
      node.style.setProperty("--sui-magnetic-x", `${x.toFixed(2)}px`);
      node.style.setProperty("--sui-magnetic-y", `${y.toFixed(2)}px`);
    };
    const rest = (): void => {
      if (node.getAttribute("data-magnetic") === "active") write("idle", 0, 0);
    };
    const move = (event: PointerEvent): void => {
      if (event.pointerType !== "mouse") return;
      if (node.matches(DISABLED) || resolveEnvironment(node).reducedMotion) {
        rest();
        return;
      }
      // The box at rest: measuring the translated one would feed the offset back.
      const box = node.getBoundingClientRect();
      const [x, y] = win.getComputedStyle(node).translate.split(" ");
      write(
        "active",
        reach(event.clientX - (box.left - pixels(x) + box.width / 2)),
        reach(event.clientY - (box.top - pixels(y) + box.height / 2)),
      );
    };

    node.setAttribute("data-magnetic", "idle");
    const disposers = [
      addDomEvent(node, "pointermove", move),
      addDomEvent(node, "pointerleave", rest),
      addDomEvent(node, "pointercancel", rest),
    ];
    return () => {
      for (const dispose of disposers) dispose();
      node.removeAttribute("data-magnetic");
      node.style.removeProperty("--sui-magnetic-x");
      node.style.removeProperty("--sui-magnetic-y");
    };
  };
}

export const magnetic: Effect = createMagnetic();
