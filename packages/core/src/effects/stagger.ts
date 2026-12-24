import { resolveEnvironment } from "../environment/environment";
import type { Effect } from "../types";

export interface StaggerOptions {
  /** Highest index handed out, so a long list does not keep arriving. Defaults to 12. */
  readonly limit?: number | undefined;
}

export interface StaggerAttributes {
  readonly "data-stagger": "in";
}

export interface StaggerCssVars {
  // --- written ---
  "--sui-stagger-index": "<integer>";
}

// Marked once the run has ended, so a reinstall before that (StrictMode) replays it.
const played = new WeakSet<HTMLElement>();

export function createStagger(options: StaggerOptions = {}): Effect {
  const limit = options.limit ?? 12;

  return (node) => {
    if (!node?.ownerDocument.defaultView || played.has(node)) return undefined;
    const children = [...node.children] as HTMLElement[];
    if (children.length === 0 || resolveEnvironment(node).reducedMotion) {
      played.add(node);
      return undefined;
    }

    for (const [index, child] of children.entries()) {
      child.style.setProperty("--sui-stagger-index", String(Math.min(index, limit)));
    }
    node.setAttribute("data-stagger", "in");

    let live = true;
    const entries = children
      .flatMap((child) => child.getAnimations())
      .filter((entry) => Number.isFinite(Number(entry.effect?.getComputedTiming().endTime)));
    void Promise.allSettled(entries.map((entry) => entry.finished)).then(() => {
      if (!live) return;
      played.add(node);
      node.removeAttribute("data-stagger");
    });

    return () => {
      live = false;
      node.removeAttribute("data-stagger");
      for (const child of children) child.style.removeProperty("--sui-stagger-index");
    };
  };
}

export const stagger: Effect = createStagger();
