import { resolveEnvironment } from "../environment/environment";
import type { Effect } from "../types";

export interface ClipRevealAttributes {
  readonly "data-reveal": "in";
}

export interface ClipRevealCssVars {
  // --- written ---
  "--sui-reveal-x": "<length>";
  "--sui-reveal-y": "<length>";
  "--sui-reveal-radius": "<length>";
}

const RECENT_MS = 1000;

let press: { x: number; y: number; time: number; doc: Document | null } | undefined;

// Listening from the import on: the press that mounts an element happens before
// its ref runs.
if (typeof document !== "undefined") {
  document.addEventListener(
    "pointerdown",
    (event) => {
      const doc = (event.target as Node).ownerDocument;
      press = { x: event.clientX, y: event.clientY, time: event.timeStamp, doc };
    },
    { capture: true, passive: true },
  );
}

const played = new WeakSet<HTMLElement>();

function originOf(node: HTMLElement, win: Window, box: DOMRect): { x: number; y: number } {
  const doc = node.ownerDocument;
  if (press && press.doc === doc && win.performance.now() - press.time < RECENT_MS) return press;
  const focused = doc.activeElement;
  const from =
    focused && focused !== doc.body && focused !== doc.documentElement
      ? focused.getBoundingClientRect()
      : box;
  return { x: from.left + from.width / 2, y: from.top + from.height / 2 };
}

export const clipReveal: Effect = (node) => {
  const win = node?.ownerDocument.defaultView;
  if (!node || !win || played.has(node)) return undefined;
  if (resolveEnvironment(node).reducedMotion) {
    played.add(node);
    return undefined;
  }

  const box = node.getBoundingClientRect();
  const origin = originOf(node, win, box);
  const x = origin.x - box.left;
  const y = origin.y - box.top;
  const radius = Math.hypot(
    Math.max(Math.abs(x), Math.abs(box.width - x)),
    Math.max(Math.abs(y), Math.abs(box.height - y)),
  );
  node.style.setProperty("--sui-reveal-x", `${x.toFixed(2)}px`);
  node.style.setProperty("--sui-reveal-y", `${y.toFixed(2)}px`);
  node.style.setProperty("--sui-reveal-radius", `${Math.ceil(radius)}px`);
  node.setAttribute("data-reveal", "in");

  let live = true;
  const entries = node
    .getAnimations()
    .filter((entry) => Number.isFinite(Number(entry.effect?.getComputedTiming().endTime)));
  void Promise.allSettled(entries.map((entry) => entry.finished)).then(() => {
    if (!live) return;
    played.add(node);
    node.removeAttribute("data-reveal");
  });

  return () => {
    live = false;
    node.removeAttribute("data-reveal");
    node.style.removeProperty("--sui-reveal-x");
    node.style.removeProperty("--sui-reveal-y");
    node.style.removeProperty("--sui-reveal-radius");
  };
};
