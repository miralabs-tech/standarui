import { resolveEnvironment } from "../../environment/environment";
import { settleTo } from "../../gesture/settle";
import { controlThreshold, trackDragAxis } from "../../interaction/drag-axis";
import type { Direction } from "../../types";
import { resistOffset, sideOf, staysOpen } from "./swipe-actions.math";
import type { SwipeActionsSide } from "./swipe-actions.types";

const OFFSET = "--sui-swipe-actions-offset";
const SIZE = "--sui-swipe-actions-size";

export interface SwipeOptions {
  readonly dir: () => Direction | undefined;
  isDisabled(): boolean;
  openSide(): SwipeActionsSide | null;
  groupOf(side: SwipeActionsSide): HTMLElement | null;
  onSide(side: SwipeActionsSide | null): void;
  onRelease(side: SwipeActionsSide | null): void;
}

export interface SwipeController {
  /** Carries the content to the resting place of `side`, `null` being closed. */
  rest(side: SwipeActionsSide | null, velocity?: number): void;
  destroy(): void;
}

export function trackSwipe(root: HTMLElement, options: SwipeOptions): SwipeController {
  let base = 0;
  let width = 0;
  let reduced = false;
  let settling: Animation | null = null;

  const sizeOf = (side: SwipeActionsSide | null): number =>
    side === null ? 0 : (options.groupOf(side)?.offsetWidth ?? 0);

  const write = (name: string, value: number): void => {
    if (value === 0) root.style.removeProperty(name);
    else root.style.setProperty(name, `${value}px`);
  };

  const rest = (side: SwipeActionsSide | null, velocity = 0): void => {
    const from = root.style.getPropertyValue(OFFSET) || "0px";
    const size = sizeOf(side);
    const offset = side === "end" ? -size : size;
    root.removeAttribute("data-swiping");
    if (side !== null) write(SIZE, size);
    const to = `${offset}px`;
    if (from === to) return;
    settling?.cancel();
    settling = null;
    write(OFFSET, offset);
    if (resolveEnvironment(root).reducedMotion) return;
    settling = settleTo(root, { property: OFFSET, from, to, velocity });
  };

  const follow = (position: number): number => {
    const offset = base + position;
    const side = sideOf(offset);
    const size = sizeOf(side);
    if (side !== null) write(SIZE, size);
    const drawn = resistOffset(offset, size, width, !reduced);
    write(OFFSET, drawn);
    options.onSide(side);
    return offset;
  };

  const stop = trackDragAxis(root, {
    axis: "inline",
    dir: options.dir,
    cancelOnSecondPointer: true,
    threshold: controlThreshold(root),
    canStart: (event) =>
      (event.pointerType === "touch" || event.pointerType === "pen") && !options.isDisabled(),
    onDragStart({ position }) {
      width = root.offsetWidth;
      reduced = resolveEnvironment(root).reducedMotion;
      const side = options.openSide();
      settling?.cancel();
      settling = null;
      base = side === null ? 0 : side === "end" ? -sizeOf(side) : sizeOf(side);
      root.setAttribute("data-swiping", "");
      follow(position);
    },
    onDrag: ({ position }) => void follow(position),
    onDragEnd({ position, velocity }) {
      const offset = follow(position);
      const side = sideOf(offset);
      const next = staysOpen(offset, sizeOf(side), velocity) ? side : null;
      rest(next, velocity);
      options.onRelease(next);
    },
    onDragCancel() {
      const side = options.openSide();
      rest(side);
      options.onRelease(side);
    },
  });

  return {
    rest,
    destroy() {
      stop();
      settling?.cancel();
      root.removeAttribute("data-swiping");
      root.style.removeProperty(OFFSET);
      root.style.removeProperty(SIZE);
    },
  };
}
