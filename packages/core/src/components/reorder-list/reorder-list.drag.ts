import { addDomEvent } from "../../dom/event";
import { resolveEnvironment } from "../../environment/environment";
import { settleTo } from "../../gesture/settle";
import { trackDragAxis } from "../../interaction/drag-axis";
import { getItemEls } from "./reorder-list.dom";
import { type ReorderRect, shiftsFor, targetIndex } from "./reorder-list.math";

const OFFSET = "--sui-reorder-list-offset";
const SHIFT = "--sui-reorder-list-shift";
const EDGE = 40;
const SPEED = 12;

export interface ReorderDragOptions {
  isDisabled(): boolean;
  onDrop(drop: {
    readonly key: string;
    readonly from: number;
    readonly to: number;
    readonly tops: ReadonlyMap<string, number>;
  }): void;
}

export interface ReorderDragController {
  cancel(): void;
  destroy(): void;
}

export function measureTops(root: HTMLElement): Map<string, number> {
  return new Map(
    getItemEls(root).map((node) => [node.dataset.key ?? "", node.getBoundingClientRect().top]),
  );
}

export function glide(root: HTMLElement, tops: ReadonlyMap<string, number>, moved: string): void {
  if (resolveEnvironment(root).reducedMotion) return;
  for (const node of getItemEls(root)) {
    const key = node.dataset.key ?? "";
    const before = tops.get(key);
    if (before === undefined) continue;
    const delta = before - node.getBoundingClientRect().top;
    if (Math.abs(delta) < 1) continue;
    settleTo(node, {
      property: key === moved ? OFFSET : SHIFT,
      from: `${delta}px`,
      to: "0px",
      velocity: 0.3,
    });
  }
}

function scrollerOf(node: HTMLElement): Element | null {
  const win = node.ownerDocument.defaultView;
  let parent: HTMLElement | null = node;
  while (parent !== null && win !== null) {
    const { overflowY } = win.getComputedStyle(parent);
    if (/auto|scroll/.test(overflowY) && parent.scrollHeight > parent.clientHeight) return parent;
    parent = parent.parentElement;
  }
  return node.ownerDocument.scrollingElement;
}

interface Drag {
  readonly key: string;
  readonly from: number;
  readonly nodes: readonly HTMLElement[];
  readonly rects: readonly ReorderRect[];
  readonly scroller: Element | null;
  readonly scrolled: number;
  readonly maxScroll: number;
  readonly startY: number;
  pointerY: number;
  to: number;
}

export function trackReorderDrag(
  root: HTMLElement,
  options: ReorderDragOptions,
): ReorderDragController {
  let pressed: { readonly key: string; readonly y: number } | null = null;
  let drag: Drag | null = null;
  let stopWatching: VoidFunction = () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView;

  const offsetOf = (current: Drag): number =>
    current.pointerY - current.startY + (current.scroller?.scrollTop ?? 0) - current.scrolled;

  const paint = (): void => {
    if (drag === null) return;
    const offset = offsetOf(drag);
    drag.to = targetIndex(drag.rects, drag.from, offset);
    const shifts = shiftsFor(drag.rects, drag.from, drag.to);
    for (const [index, node] of drag.nodes.entries()) {
      if (index === drag.from) node.style.setProperty(OFFSET, `${offset}px`);
      else node.style.setProperty(SHIFT, `${shifts[index] ?? 0}px`);
    }
  };

  const autoScroll = (): void => {
    const scroller = drag?.scroller;
    if (drag === null || scroller === null || scroller === undefined || win === null) return;
    const page = scroller === doc.scrollingElement;
    const box = page ? { top: 0, bottom: win.innerHeight } : scroller.getBoundingClientRect();
    const top = Math.max(box.top, 0);
    const bottom = Math.min(box.bottom, win.innerHeight);
    const step = drag.pointerY < top + EDGE ? -SPEED : drag.pointerY > bottom - EDGE ? SPEED : 0;
    if (step === 0) return;
    const before = scroller.scrollTop;
    scroller.scrollTop = before + Math.min(step, Math.max(0, drag.maxScroll - before));
    if (scroller.scrollTop !== before) paint();
  };

  const finish = (): Drag | null => {
    const current = drag;
    if (current === null) return null;
    drag = null;
    stopWatching();
    root.removeAttribute("data-dragging");
    for (const node of current.nodes) {
      node.removeAttribute("data-dragging");
      node.style.removeProperty(OFFSET);
      node.style.removeProperty(SHIFT);
    }
    return current;
  };

  const comeBack = (): void => {
    if (drag === null) return;
    const tops = measureTops(root);
    const current = finish();
    if (current !== null) glide(root, tops, current.key);
  };

  const track = (): VoidFunction =>
    trackDragAxis(root, {
      axis: "block",
      cancelOnSecondPointer: true,
      canStart(event) {
        if (options.isDisabled()) return false;
        const handle = (event.target as Element | null)?.closest(
          '[data-part~="reorder-list:handle"]',
        );
        const item = handle?.closest<HTMLElement>("[data-reorder-list]");
        const key = item?.dataset.reorderList === root.id ? item.dataset.key : undefined;
        pressed = key === undefined ? null : { key, y: event.clientY };
        return pressed !== null;
      },
      onDragStart({ originalEvent }) {
        if (pressed === null) return;
        const { key, y } = pressed;
        const nodes = getItemEls(root);
        const from = nodes.findIndex((node) => node.dataset.key === key);
        const own = nodes[from];
        if (own === undefined) return;
        const scroller = scrollerOf(root);
        drag = {
          key,
          from,
          nodes,
          rects: nodes.map((node) => {
            const { top, height } = node.getBoundingClientRect();
            return { top, height };
          }),
          scroller,
          scrolled: scroller?.scrollTop ?? 0,
          maxScroll: (scroller?.scrollHeight ?? 0) - (scroller?.clientHeight ?? 0),
          startY: y,
          pointerY: originalEvent.clientY,
          to: from,
        };
        root.setAttribute("data-dragging", "");
        // Firefox's scroll anchoring follows the translated item and scrolls on its own.
        const anchored = scroller as HTMLElement | null;
        const overflowAnchor = anchored?.style.getPropertyValue("overflow-anchor") ?? "";
        anchored?.style.setProperty("overflow-anchor", "none");
        own.setAttribute("data-dragging", "");

        const offKey = addDomEvent(
          doc,
          "keydown",
          (event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            cancel();
          },
          { capture: true },
        );
        const offScroll = addDomEvent(doc, "scroll", paint, { capture: true });
        let frame = 0;
        const loop = (): void => {
          autoScroll();
          frame = win?.requestAnimationFrame(loop) ?? 0;
        };
        frame = win?.requestAnimationFrame(loop) ?? 0;
        stopWatching = () => {
          offKey();
          offScroll();
          win?.cancelAnimationFrame(frame);
          anchored?.style.setProperty("overflow-anchor", overflowAnchor);
          stopWatching = () => {};
        };
        paint();
      },
      onDrag({ originalEvent }) {
        if (drag === null) return;
        drag.pointerY = originalEvent.clientY;
        paint();
      },
      onDragEnd({ originalEvent }) {
        if (drag === null) return;
        drag.pointerY = originalEvent.clientY;
        paint();
        const tops = measureTops(root);
        const current = finish();
        if (current === null) return;
        if (current.to === current.from) {
          glide(root, tops, current.key);
          return;
        }
        options.onDrop({ key: current.key, from: current.from, to: current.to, tops });
      },
      onDragCancel: comeBack,
    });

  let stop = track();

  // `drag-axis` has no cancel of its own: tracking again drops the armed pointer.
  function cancel(): void {
    if (drag === null) return;
    stop();
    comeBack();
    stop = track();
  }

  return {
    cancel,
    destroy() {
      stop();
      finish();
    },
  };
}
