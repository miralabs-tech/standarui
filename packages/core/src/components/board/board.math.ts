import type { BoardColumn, BoardPosition, BoardStep } from "./board.types";

export function findCard(columns: readonly BoardColumn[], key: string): BoardPosition | undefined {
  for (const column of columns) {
    const index = column.items.findIndex((item) => item.key === key);
    if (index >= 0) return { column: column.key, index };
  }
  return undefined;
}

export function othersIn(columns: readonly BoardColumn[], column: string, key: string): string[] {
  const items = columns.find((each) => each.key === column)?.items ?? [];
  return items.map((item) => item.key).filter((each) => each !== key);
}

export function beforeKey(
  columns: readonly BoardColumn[],
  key: string,
  to: BoardPosition,
): string | null {
  return othersIn(columns, to.column, key)[to.index] ?? null;
}

export function stepTarget(
  columns: readonly BoardColumn[],
  key: string,
  target: BoardPosition,
  step: BoardStep,
  rtl: boolean,
): BoardPosition {
  const count = (column: string): number => othersIn(columns, column, key).length;
  const { column, index } = target;
  if (step === "up") return { column, index: Math.max(0, index - 1) };
  if (step === "down") return { column, index: Math.min(count(column), index + 1) };
  if (step === "home") return { column, index: 0 };
  if (step === "end") return { column, index: count(column) };
  const at = columns.findIndex((each) => each.key === column);
  const next = columns[at + (step === "right" ? 1 : -1) * (rtl ? -1 : 1)];
  if (next === undefined) return target;
  return { column: next.key, index: Math.min(index, count(next.key)) };
}

export interface BoardRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** The column under the point, or the nearest one horizontally. `-1` without columns. */
export function columnAt(rects: readonly BoardRect[], x: number, y: number): number {
  let best = -1;
  let bestX = Number.POSITIVE_INFINITY;
  let bestY = Number.POSITIVE_INFINITY;
  for (const [index, { left, top, width, height }] of rects.entries()) {
    const dx = Math.max(left - x, 0, x - left - width);
    const dy = Math.max(top - y, 0, y - top - height);
    if (dx < bestX || (dx === bestX && dy < bestY)) {
      best = index;
      bestX = dx;
      bestY = dy;
    }
  }
  return best;
}

export function indexAt(
  rects: readonly { readonly top: number; readonly height: number }[],
  y: number,
): number {
  const at = rects.findIndex((rect) => rect.top + rect.height / 2 > y);
  return at < 0 ? rects.length : at;
}
