import { resolveEnvironment } from "../../environment/environment";
import { rubberBand } from "../../gesture/rubber-band";
import { settleTo } from "../../gesture/settle";
import { trackDragAxis } from "../../interaction/drag-axis";
import type { Direction } from "../../types";
import type { ToastPlacement, ToastRecord } from "./toast.types";

const OFFSET = "--sui-toast-swipe-offset";
const HOLD = "swipe";
const DISMISS_VELOCITY = 0.11;
const DISMISS_RATIO = 0.45;
const SWIPE_THRESHOLD = 4;
// A browser still sends the click of a finger that slipped by 15 px.
const CONTROL_SWIPE_THRESHOLD = 16;

export interface ToastSwipeOptions {
  readonly placement: ToastPlacement;
  readonly dir: Direction | undefined;
  /** The card a press may swipe, or `null`. */
  pick(event: PointerEvent): { readonly id: string; readonly node: HTMLElement } | null;
  recordOf(id: string): ToastRecord | undefined;
  hold(reason: string): void;
  release(reason: string): void;
  dismiss(id: string): void;
}

interface Swipe {
  readonly id: string;
  readonly node: HTMLElement;
  width: number;
  reduced: boolean;
}

export function trackToastSwipe(group: HTMLElement, options: ToastSwipeOptions): VoidFunction {
  const settling = new WeakMap<HTMLElement, Animation>();
  let pressed: Swipe | null = null;
  let swipe: Swipe | null = null;
  let onControl = false;

  const allows = (record: ToastRecord, direction: number): boolean => {
    if (!record.closable) return false;
    if (options.placement.endsWith("-end")) return direction > 0;
    if (options.placement.endsWith("-start")) return direction < 0;
    return true;
  };

  const finish = (): void => {
    if (swipe === null) return;
    swipe.node.removeAttribute("data-swiping");
    swipe = null;
    options.release(HOLD);
  };

  const comeBack = (velocity: number): void => {
    if (swipe === null) return;
    const { node, reduced } = swipe;
    const from = node.style.getPropertyValue(OFFSET);
    node.style.removeProperty(OFFSET);
    finish();
    if (reduced || from === "") return;
    const animation = settleTo(node, { property: OFFSET, from, to: "0px", velocity });
    if (animation === null) return;
    settling.set(node, animation);
    node.setAttribute("data-settling", "");
    const done = (): void => {
      if (settling.get(node) !== animation) return;
      settling.delete(node);
      node.removeAttribute("data-settling");
    };
    animation.finished.then(done, done);
  };

  const follow = (position: number): void => {
    if (swipe === null) return;
    const record = options.recordOf(swipe.id);
    // Dismissed by something else mid-gesture: the exit keeps the offset it left from.
    if (record?.status !== "visible") {
      finish();
      return;
    }
    const { node, width, reduced } = swipe;
    const free = allows(record, Math.sign(position));
    const drawn = free ? position : reduced ? 0 : rubberBand(position, width);
    node.style.setProperty(OFFSET, `${drawn}px`);
  };

  const stop = trackDragAxis(group, {
    axis: "inline",
    dir: options.dir,
    cancelOnSecondPointer: true,
    threshold: () => (onControl ? CONTROL_SWIPE_THRESHOLD : SWIPE_THRESHOLD),
    canStart(event) {
      if (event.pointerType !== "touch" && event.pointerType !== "pen") return false;
      const picked = options.pick(event);
      pressed = picked === null ? null : { ...picked, width: 0, reduced: false };
      const control = (event.target as Element).closest("button, a[href], [role='button']");
      onControl = control !== null && picked?.node.contains(control) === true;
      return pressed !== null;
    },
    onDragStart({ position }) {
      if (pressed === null) return;
      swipe = pressed;
      const { node } = swipe;
      swipe.width = node.offsetWidth;
      swipe.reduced = resolveEnvironment(node).reducedMotion;
      settling.get(node)?.cancel();
      settling.delete(node);
      node.removeAttribute("data-settling");
      node.setAttribute("data-swiping", "");
      options.hold(HOLD);
      follow(position);
    },
    onDrag: ({ position }) => follow(position),
    onDragEnd({ position, velocity }) {
      if (swipe === null) return;
      const { id, node, width } = swipe;
      const record = options.recordOf(id);
      if (record?.status !== "visible") {
        finish();
        return;
      }
      const direction = Math.sign(position);
      const towards = velocity * direction;
      const thrown =
        towards >= DISMISS_VELOCITY ||
        (towards > -DISMISS_VELOCITY && position * direction >= width * DISMISS_RATIO);
      if (direction === 0 || !allows(record, direction) || !thrown) {
        follow(position);
        comeBack(velocity);
        return;
      }
      node.style.setProperty(OFFSET, `${position}px`);
      node.setAttribute("data-swipe-out", direction > 0 ? "end" : "start");
      node.removeAttribute("data-swiping");
      // Dismissed before the hold is released, so its clock does not restart.
      options.dismiss(id);
      finish();
    },
    onDragCancel: () => comeBack(0),
  });

  return () => {
    stop();
    comeBack(0);
  };
}
