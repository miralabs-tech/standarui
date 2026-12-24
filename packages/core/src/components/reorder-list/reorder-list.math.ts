export interface ReorderRect {
  readonly top: number;
  readonly height: number;
}

export function moveKey<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [moved] = next.splice(from, 1);
  if (moved !== undefined) next.splice(to, 0, moved);
  return next;
}

/** The index the dragged item would land on, `offset` px away from its place. */
export function targetIndex(rects: readonly ReorderRect[], from: number, offset: number): number {
  const own = rects[from];
  if (own === undefined) return from;
  let to = from;
  for (const [index, rect] of rects.entries()) {
    const middle = rect.top + rect.height / 2;
    if (index > from && own.top + own.height + offset > middle) to = Math.max(to, index);
    if (index < from && own.top + offset < middle) to = Math.min(to, index);
  }
  return to;
}

/** How far each other item moves so that `from` can sit at `to`. */
export function shiftsFor(rects: readonly ReorderRect[], from: number, to: number): number[] {
  const own = rects[from];
  const first = rects[0];
  const second = rects[1];
  const gap = first && second ? second.top - first.top - first.height : 0;
  const room = (own?.height ?? 0) + gap;
  return rects.map((_, index) => {
    if (index > from && index <= to) return -room;
    if (index < from && index >= to) return room;
    return 0;
  });
}
