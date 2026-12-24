import { addDomEvent, isPrimaryPointer } from "../dom/event";
import { resolveEnvironment } from "../environment/environment";
import type { Effect } from "../types";

export interface TiltOptions {
  /** Steepest angle either way, in degrees. Defaults to 8. */
  readonly max?: number | undefined;
  /** Degrees per px/ms of horizontal velocity. Defaults to 6. */
  readonly factor?: number | undefined;
}

export interface TiltCssVars {
  // --- written ---
  "--sui-tilt": "<angle>";
}

const RESTING_AFTER_MS = 100;
const SMOOTHING_MS = 80;

export function createTilt(options: TiltOptions = {}): Effect {
  const max = options.max ?? 8;
  const factor = options.factor ?? 6;

  return (node) => {
    const win = node?.ownerDocument.defaultView;
    if (!node || !win) return undefined;

    let pointerId: number | null = null;
    let x = 0;
    let time = 0;
    let movedAt = 0;
    let velocity = 0;
    let angle = 0;
    let frame = 0;
    let frameTime = 0;
    let unlisten: VoidFunction = () => {};

    const still = (): void => {
      win.cancelAnimationFrame(frame);
      frame = 0;
      frameTime = 0;
      angle = 0;
      node.style.removeProperty("--sui-tilt");
    };

    const step = (now: number): void => {
      frame = 0;
      if (resolveEnvironment(node).reducedMotion) {
        still();
        return;
      }
      const elapsed = frameTime === 0 ? 16 : Math.min(64, now - frameTime);
      frameTime = now;
      const moving = pointerId !== null && win.performance.now() - movedAt < RESTING_AFTER_MS;
      const target = moving ? Math.max(-max, Math.min(max, velocity * factor)) : 0;
      angle += (target - angle) * (1 - Math.exp(-elapsed / SMOOTHING_MS));
      const settled = target === 0 && Math.abs(angle) < 0.05;
      if (settled) angle = 0;
      node.style.setProperty("--sui-tilt", `${Number(angle.toFixed(2))}deg`);
      if (settled) frameTime = 0;
      else frame = win.requestAnimationFrame(step);
    };

    const run = (): void => {
      if (frame === 0) frame = win.requestAnimationFrame(step);
    };

    const release = (): void => {
      unlisten();
      unlisten = () => {};
      pointerId = null;
      if (angle !== 0) run();
    };

    const move = (event: PointerEvent): void => {
      if (event.pointerId !== pointerId) return;
      if (event.pointerType === "mouse" && event.buttons === 0) {
        release();
        return;
      }
      const elapsed = event.timeStamp - time;
      if (elapsed <= 0) return;
      velocity = (event.clientX - x) / elapsed;
      x = event.clientX;
      time = event.timeStamp;
      movedAt = win.performance.now();
      if (resolveEnvironment(node).reducedMotion) still();
      else run();
    };

    const end = (event: PointerEvent): void => {
      if (event.pointerId === pointerId) release();
    };

    const offDown = addDomEvent(node, "pointerdown", (event: PointerEvent) => {
      if (!isPrimaryPointer(event)) return;
      release();
      pointerId = event.pointerId;
      x = event.clientX;
      time = event.timeStamp;
      velocity = 0;
      // Heard on the document and never captured, so a drag tracked on this node
      // keeps its events.
      const doc = node.ownerDocument;
      const off = [
        addDomEvent(doc, "pointermove", move, { capture: true }),
        addDomEvent(doc, "pointerup", end, { capture: true }),
        addDomEvent(doc, "pointercancel", end, { capture: true }),
      ];
      unlisten = () => {
        for (const dispose of off) dispose();
      };
    });

    return () => {
      offDown();
      unlisten();
      pointerId = null;
      still();
    };
  };
}

export const tilt: Effect = createTilt();
