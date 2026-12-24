import { resolveEnvironment } from "../environment/environment";
import type { Effect } from "../types";

export interface ShakeAttributes {
  readonly "data-shake": "";
}

const INVALID = '[aria-invalid="true"], [data-invalid]';
const FALLBACK_MS = 1000;

const runs = new WeakMap<HTMLElement, VoidFunction>();
// Kept past the cleanup: a ref composed during render is reinstalled by the very
// commit that turns a field invalid.
const known = new WeakMap<HTMLElement, ReadonlySet<Element>>();

export function playShake(node: HTMLElement | null): void {
  const win = node?.ownerDocument.defaultView;
  if (!node || !win || resolveEnvironment(node).reducedMotion) return;
  runs.get(node)?.();
  // Flushes the removal above, so a second run restarts the animation.
  node.getBoundingClientRect();
  node.setAttribute("data-shake", "");

  const stop = (): void => {
    win.clearTimeout(timer);
    node.removeEventListener("animationend", end);
    node.removeAttribute("data-shake");
    runs.delete(node);
  };
  const end = (event: AnimationEvent): void => {
    if (event.target === node) stop();
  };
  node.addEventListener("animationend", end);
  const timer = win.setTimeout(stop, FALLBACK_MS);
  runs.set(node, stop);
}

export const shake: Effect = (node) => {
  const win = node?.ownerDocument.defaultView;
  if (!node || !win) return undefined;

  const check = (): void => {
    const before = known.get(node);
    const now = new Set<Element>(node.querySelectorAll(INVALID));
    if (node.matches(INVALID)) now.add(node);
    known.set(node, now);
    if (before && [...now].some((element) => !before.has(element))) playShake(node);
  };

  check();
  const observer = new win.MutationObserver(check);
  observer.observe(node, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["aria-invalid", "data-invalid"],
  });
  return () => {
    observer.disconnect();
    runs.get(node)?.();
  };
};
