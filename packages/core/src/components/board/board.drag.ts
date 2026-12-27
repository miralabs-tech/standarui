import { setStyle } from "../../dom/attrs";
import { addDomEvent, isPrimaryPointer } from "../../dom/event";
import { resolveEnvironment } from "../../environment/environment";
import { settleTo } from "../../gesture/settle";
import { getCardEl, getCardEls, getColumnEls, getSlotEl } from "./board.dom";
import { columnAt, indexAt } from "./board.math";
import type { BoardPoint, BoardPosition } from "./board.types";

const X = "--sui-board-x";
const Y = "--sui-board-y";
export const SLOT_HEIGHT = "--sui-board-slot-height";
const THRESHOLD = 4;
const EDGE = 40;
const SPEED = 12;
const CONTROL =
  'button, a[href], input, select, textarea, label, [contenteditable]:not([contenteditable="false"]), [tabindex]';

export interface BoardDragOptions {
  isDisabled(): boolean;
  onStart(key: string): void;
  onOver(to: BoardPosition): void;
  onDrop(points: ReadonlyMap<string, BoardPoint>): void;
  onCancel(): void;
}

export interface BoardDragController {
  cancel(): void;
  destroy(): void;
}

export function measureCards(root: HTMLElement): Map<string, BoardPoint> {
  return new Map(
    getCardEls(root).map((node) => {
      const { left, top } = node.getBoundingClientRect();
      return [node.dataset.key ?? "", { left, top }];
    }),
  );
}

export function glide(
  root: HTMLElement,
  points: ReadonlyMap<string, BoardPoint>,
  key: string,
): void {
  if (resolveEnvironment(root).reducedMotion) return;
  const node = getCardEl(root, key);
  const before = points.get(key);
  if (node === undefined || before === undefined) return;
  const box = node.getBoundingClientRect();
  for (const [property, delta] of [
    [X, before.left - box.left],
    [Y, before.top - box.top],
  ] as const) {
    if (Math.abs(delta) < 1) continue;
    settleTo(node, { property, from: `${delta}px`, to: "0px", velocity: 0.3 });
  }
}

/** Glides a card that goes back, once the slot no longer adds to its column. */
export function glideBack(
  root: HTMLElement,
  points: ReadonlyMap<string, BoardPoint>,
  key: string,
): void {
  const win = root.ownerDocument.defaultView;
  if (getSlotEl(root) === null || win === null) {
    glide(root, points, key);
    return;
  }
  const observer = new win.MutationObserver(() => {
    if (getSlotEl(root) !== null) return;
    observer.disconnect();
    glide(root, points, key);
  });
  observer.observe(root, { subtree: true, childList: true });
}

/** Out of the flow, so that no scrolling column clips the card. */
function float(node: HTMLElement, { left, top, width, height }: DOMRect): VoidFunction {
  return setStyle(node, {
    position: "fixed",
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
    "margin-top": "0px",
    "margin-right": "0px",
    "margin-bottom": "0px",
    "margin-left": "0px",
    "box-sizing": "border-box",
  });
}

function scrollerOf(node: HTMLElement, axis: "x" | "y"): Element | null {
  const win = node.ownerDocument.defaultView;
  let parent: HTMLElement | null = node;
  while (parent !== null && win !== null) {
    const style = win.getComputedStyle(parent);
    const overflows =
      axis === "x"
        ? parent.scrollWidth > parent.clientWidth
        : parent.scrollHeight > parent.clientHeight;
    if (/auto|scroll/.test(axis === "x" ? style.overflowX : style.overflowY) && overflows) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return node.ownerDocument.scrollingElement;
}

interface Press {
  readonly pointerId: number;
  readonly key: string;
  readonly x: number;
  readonly y: number;
}

interface Scroller {
  readonly node: Element;
  readonly min: number;
  readonly max: number;
}

interface Drag {
  readonly key: string;
  readonly node: HTMLElement;
  readonly box: DOMRect;
  land: VoidFunction | null;
  readonly grabX: number;
  readonly grabY: number;
  readonly sideways: Scroller | null;
  readonly columns: ReadonlyMap<string, Scroller | null>;
  x: number;
  y: number;
  shiftX: number;
  shiftY: number;
  over: string;
}

export function trackBoardDrag(root: HTMLElement, options: BoardDragOptions): BoardDragController {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  let press: Press | null = null;
  let drag: Drag | null = null;
  let swallowClick = false;
  let unlisten: VoidFunction = () => {};
  let stopWatching: VoidFunction = () => {};

  const keyUnder = (event: PointerEvent): string | null => {
    const target = event.target as Element;
    const card = target.closest<HTMLElement>("[data-board]");
    if (card === null || card.dataset.board !== root.id) return null;
    const draggable = target.closest('[draggable="true" i]');
    if (draggable !== null && root.contains(draggable)) return null;
    const key = card.dataset.key ?? null;
    const handle = target.closest('[data-part~="board:handle"]');
    if (handle !== null && card.contains(handle)) return key;
    if (event.pointerType !== "mouse") return null;
    const control = target.closest(CONTROL);
    return control !== null && control !== card && card.contains(control) ? null : key;
  };

  const paint = (): void => {
    if (drag === null) return;
    const node = getCardEl(root, drag.key);
    if (node === undefined) return;
    // Not before the slot holds its place, or the column shrinks and loses its scroll.
    if (drag.land === null && getSlotEl(root) !== null) drag.land = float(drag.node, drag.box);
    const box = node.getBoundingClientRect();
    // The slot moves the card's own place, so the offset is taken from where it sits now.
    drag.shiftX = drag.x - drag.grabX - (box.left - drag.shiftX);
    drag.shiftY = drag.y - drag.grabY - (box.top - drag.shiftY);
    node.style.setProperty(X, `${drag.shiftX}px`);
    node.style.setProperty(Y, `${drag.shiftY}px`);

    const columns = getColumnEls(root);
    const column =
      columns[
        columnAt(
          columns.map((each) => each.getBoundingClientRect()),
          drag.x,
          drag.y,
        )
      ];
    if (column === undefined) return;
    const others = getCardEls(root).filter(
      (each) =>
        each.dataset.key !== drag?.key &&
        each.closest(`[data-board-column="${root.id}"]`) === column,
    );
    drag.over = column.dataset.key ?? "";
    options.onOver({
      column: drag.over,
      index: indexAt(
        others.map((each) => each.getBoundingClientRect()),
        drag.y,
      ),
    });
  };

  const edges = (
    scroller: Element,
  ): { top: number; right: number; bottom: number; left: number } => {
    const view = { top: 0, left: 0, right: win?.innerWidth ?? 0, bottom: win?.innerHeight ?? 0 };
    if (scroller === doc.scrollingElement) return view;
    const box = scroller.getBoundingClientRect();
    return {
      top: Math.max(box.top, view.top),
      left: Math.max(box.left, view.left),
      right: Math.min(box.right, view.right),
      bottom: Math.min(box.bottom, view.bottom),
    };
  };

  const stepWithin = (at: number, start: number, end: number): number =>
    at < start + EDGE ? -SPEED : at > end - EDGE ? SPEED : 0;

  const limited = (from: number, step: number, { min, max }: Scroller): number =>
    step > 0 ? Math.min(step, Math.max(0, max - from)) : Math.max(step, Math.min(0, min - from));

  const autoScroll = (): void => {
    if (drag === null) return;
    let scrolled = false;
    const vertical = drag.columns.get(drag.over);
    if (vertical) {
      const box = edges(vertical.node);
      const before = vertical.node.scrollTop;
      vertical.node.scrollTop =
        before + limited(before, stepWithin(drag.y, box.top, box.bottom), vertical);
      scrolled = vertical.node.scrollTop !== before;
    }
    const { sideways } = drag;
    if (sideways !== null) {
      const box = edges(sideways.node);
      const before = sideways.node.scrollLeft;
      sideways.node.scrollLeft =
        before + limited(before, stepWithin(drag.x, box.left, box.right), sideways);
      scrolled ||= sideways.node.scrollLeft !== before;
    }
    if (scrolled) paint();
  };

  const disarm = (): void => {
    unlisten();
    unlisten = () => {};
    if (press !== null && root.hasPointerCapture(press.pointerId)) {
      root.releasePointerCapture(press.pointerId);
    }
    press = null;
  };

  const finish = (): Drag | null => {
    disarm();
    const current = drag;
    if (current === null) return null;
    drag = null;
    stopWatching();
    current.land?.();
    root.style.removeProperty(SLOT_HEIGHT);
    for (const node of [current.node, getCardEl(root, current.key)]) {
      node?.style.removeProperty(X);
      node?.style.removeProperty(Y);
    }
    return current;
  };

  const putBack = (): boolean => {
    if (drag === null) {
      disarm();
      return false;
    }
    const points = measureCards(root);
    const current = finish();
    if (current !== null) glideBack(root, points, current.key);
    return true;
  };

  const abort = (): void => {
    if (putBack()) options.onCancel();
  };

  const start = (event: PointerEvent, from: Press): void => {
    const node = getCardEl(root, from.key);
    if (node === undefined) {
      disarm();
      return;
    }
    try {
      root.setPointerCapture(from.pointerId);
    } catch {
      // A pointer already gone still gets the rest of its sequence from the document.
    }
    swallowClick = true;
    const box = node.getBoundingClientRect();
    const rtl = win?.getComputedStyle(root).direction === "rtl";

    // Limits are taken before the slot and the dragged card add to what can scroll.
    const columns = new Map<string, Scroller | null>();
    for (const column of getColumnEls(root)) {
      const list = column.querySelector<HTMLElement>('[data-part~="board:list"]') ?? column;
      const scroller = scrollerOf(list, "y");
      columns.set(
        column.dataset.key ?? "",
        scroller && { node: scroller, min: 0, max: scroller.scrollHeight - scroller.clientHeight },
      );
    }
    const across = scrollerOf(root, "x");
    const range = across === null ? 0 : across.scrollWidth - across.clientWidth;
    const sideways = across && { node: across, min: rtl ? -range : 0, max: rtl ? 0 : range };

    // Firefox's scroll anchoring follows the translated card and scrolls on its own.
    const anchored = new Set<HTMLElement>();
    for (const scroller of [sideways, ...columns.values()]) {
      if (scroller) anchored.add(scroller.node as HTMLElement);
    }
    const previous = [...anchored].map(
      (each) => [each, each.style.getPropertyValue("overflow-anchor")] as const,
    );
    for (const each of anchored) each.style.setProperty("overflow-anchor", "none");

    root.style.setProperty(SLOT_HEIGHT, `${box.height}px`);
    drag = {
      key: from.key,
      node,
      box,
      land: null,
      grabX: from.x - box.left,
      grabY: from.y - box.top,
      sideways,
      columns,
      x: event.clientX,
      y: event.clientY,
      shiftX: 0,
      shiftY: 0,
      over: "",
    };

    const offKey = addDomEvent(
      doc,
      "keydown",
      (key) => {
        if (key.key !== "Escape") return;
        key.preventDefault();
        key.stopPropagation();
        abort();
      },
      { capture: true },
    );
    const offScroll = addDomEvent(doc, "scroll", paint, { capture: true });
    const observer = win === null ? null : new win.MutationObserver(paint);
    observer?.observe(root, {
      subtree: true,
      childList: true,
      attributeFilter: ["data-lifted"],
    });
    let frame = 0;
    const loop = (): void => {
      autoScroll();
      frame = win?.requestAnimationFrame(loop) ?? 0;
    };
    frame = win?.requestAnimationFrame(loop) ?? 0;
    stopWatching = () => {
      offKey();
      offScroll();
      observer?.disconnect();
      win?.cancelAnimationFrame(frame);
      for (const [each, value] of previous) each.style.setProperty("overflow-anchor", value);
      stopWatching = () => {};
    };

    options.onStart(from.key);
    paint();
  };

  const onMove = (event: PointerEvent): void => {
    if (press === null || event.pointerId !== press.pointerId) return;
    // A mouse or a pen with no button down released where this document could not hear it.
    if (event.pointerType !== "touch" && event.buttons === 0) {
      abort();
      return;
    }
    if (drag === null) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < THRESHOLD) return;
      start(event, press);
      return;
    }
    event.preventDefault();
    drag.x = event.clientX;
    drag.y = event.clientY;
    paint();
  };

  const onUp = (event: PointerEvent): void => {
    if (press === null || event.pointerId !== press.pointerId) return;
    if (drag === null) {
      disarm();
      return;
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
    paint();
    const points = measureCards(root);
    finish();
    options.onDrop(points);
  };

  const disposers = [
    addDomEvent(root, "pointerdown", (event: PointerEvent) => {
      // A mouse or a pen pressing while a press is armed proves its release was lost.
      if (press !== null) {
        if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
        abort();
      }
      swallowClick = false;
      if (options.isDisabled() || !isPrimaryPointer(event)) return;
      const key = keyUnder(event);
      if (key === null) return;
      press = { pointerId: event.pointerId, key, x: event.clientX, y: event.clientY };
      const off = [
        addDomEvent(doc, "pointermove", onMove, { capture: true }),
        addDomEvent(doc, "pointerup", onUp, { capture: true }),
        addDomEvent(
          doc,
          "pointercancel",
          (next: PointerEvent) => {
            if (next.pointerId === press?.pointerId) abort();
          },
          { capture: true },
        ),
        addDomEvent(
          doc,
          "pointerdown",
          (next: PointerEvent) => {
            if (next.pointerId !== press?.pointerId) abort();
          },
          { capture: true },
        ),
      ];
      unlisten = () => {
        for (const dispose of off) dispose();
      };
    }),
    addDomEvent(root, "dragstart", (event: DragEvent) => {
      if (press !== null) event.preventDefault();
    }),
    addDomEvent(
      root,
      "click",
      (event: MouseEvent) => {
        if (!swallowClick || event.detail === 0) return;
        swallowClick = false;
        event.preventDefault();
        event.stopPropagation();
      },
      { capture: true },
    ),
  ];

  return {
    cancel: () => {
      putBack();
    },
    destroy() {
      finish();
      for (const dispose of disposers) dispose();
    },
  };
}
