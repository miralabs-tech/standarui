import { rubberBand } from "../../gesture/rubber-band";
import type { SwipeActionsSide } from "./swipe-actions.types";

const OPEN_VELOCITY = 0.11;
const OPEN_RATIO = 0.45;

/** The side a travel toward `offset` uncovers. */
export function sideOf(offset: number): SwipeActionsSide | null {
  if (offset === 0) return null;
  return offset > 0 ? "start" : "end";
}

/** `size` is 0 for a side without actions, which then only resists. */
export function resistOffset(
  offset: number,
  size: number,
  width: number,
  resists: boolean,
): number {
  const distance = Math.abs(offset);
  if (distance <= size) return offset;
  const past = resists ? rubberBand(distance - size, width) : 0;
  return Math.sign(offset) * (size + past);
}

export function staysOpen(offset: number, size: number, velocity: number): boolean {
  if (size <= 0 || offset === 0) return false;
  const towards = velocity * Math.sign(offset);
  if (towards >= OPEN_VELOCITY) return true;
  return towards > -OPEN_VELOCITY && Math.abs(offset) >= size * OPEN_RATIO;
}
