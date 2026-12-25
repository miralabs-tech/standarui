import { addDomEvent } from "../dom/event";
import { spotlight } from "../effects/spotlight";
import type { Effect } from "../types";

type Drop = {
  x: number;
  y: number;
  readonly share: number;
};

const CELL = 10;
const DROPS = 6;
const SHARES = Array.from({ length: DROPS }, (_, index) => DROPS + 1 - index);
const WHOLE = Math.hypot(...SHARES);

// Marching squares: a point is inside where the drops, each worth radius² / distance², add up to 1.
function outline(drops: readonly Drop[], size: number): string {
  const xs = drops.map((drop) => drop.x);
  const ys = drops.map((drop) => drop.y);
  const left = Math.min(...xs) - size - CELL;
  const top = Math.min(...ys) - size - CELL;
  const columns = Math.ceil((Math.max(...xs) + size - left) / CELL) + 2;
  const rows = Math.ceil((Math.max(...ys) + size - top) / CELL) + 2;
  const field = Array.from({ length: columns * rows }, (_, at) => {
    const x = left + (at % columns) * CELL;
    const y = top + Math.floor(at / columns) * CELL;
    return drops.reduce(
      (sum, drop) =>
        sum + (drop.share * size) ** 2 / ((x - drop.x) ** 2 + (y - drop.y) ** 2 || 1e-6),
      -1,
    );
  });

  // Each side of a cell is named by its first corner: even along x, odd along y.
  const next = new Map<number, number>();
  for (let at = 0; at < columns * (rows - 1); at += 1) {
    if (at % columns === columns - 1) continue;
    const corners = [at, at + 1, at + columns + 1, at + columns];
    const sides = [at * 2, at * 2 + 3, (at + columns) * 2, at * 2 + 1];
    const inside = corners.map((corner) => (field[corner] as number) > 0);
    const leaving = sides.filter((_, k) => inside[k] && !inside[(k + 1) % 4]);
    const entering = sides.filter((_, k) => !inside[k] && inside[(k + 1) % 4]);
    if (inside[0]) entering.reverse();
    for (const [k, side] of leaving.entries()) next.set(side, entering[k] as number);
  }

  const crossing = (side: number): [number, number] => {
    const from = side >> 1;
    const along = side & 1;
    const start = field[from] as number;
    const share = start / (start - (field[from + (along ? columns : 1)] as number));
    const column = (from % columns) + (along ? 0 : share);
    const row = Math.floor(from / columns) + (along ? share : 0);
    return [left + column * CELL, top + row * CELL];
  };

  let path = "";
  for (const first of next.keys()) {
    const loop: [number, number][] = [];
    for (let side = first; next.has(side); ) {
      loop.push(crossing(side));
      const following = next.get(side) as number;
      next.delete(side);
      side = following;
    }
    const middle = (k: number): string => {
      const [x, y] = loop[k % loop.length] as [number, number];
      const [nextX, nextY] = loop[(k + 1) % loop.length] as [number, number];
      return `${((x + nextX) / 2).toFixed(1)} ${((y + nextY) / 2).toFixed(1)}`;
    };
    path += `M${middle(0)}`;
    for (let k = 1; k <= loop.length; k += 1) {
      const [x, y] = loop[k % loop.length] as [number, number];
      path += `Q${x.toFixed(1)} ${y.toFixed(1)} ${middle(k)}`;
    }
    path += "Z";
  }
  return path;
}

/** For the element that holds the layer. It also is the spotlight effect, which says when to open. */
export const liquidReveal: Effect = (node) => {
  const layer = node?.querySelector<HTMLElement>(":scope > [data-liquid-reveal]");
  const view = node?.ownerDocument.defaultView;
  if (!node || !layer || !view) return undefined;
  const stop = spotlight(node);
  const style = view.getComputedStyle(layer);
  const drops: Drop[] = SHARES.map((share) => ({ x: 0, y: 0, share: share / WHOLE }));
  const aim = { x: 0, y: 0 };
  let open = 0;
  let frame = 0;
  let last = 0;

  const tick = (now: number): void => {
    const lag = Math.max(
      Number.parseFloat(style.getPropertyValue("--sui-liquid-reveal-lag")) || 0,
      0,
    );
    const seconds = last === 0 ? 1 / 60 : Math.min(now - last, 50) / 1000;
    const step = 1 - Math.exp((-seconds * DROPS) / lag);
    const wanted = node.getAttribute("data-spotlight") === "pointer" ? 1 : 0;
    let moving = false;
    const approach = (from: number, to: number, near: number): number => {
      if (Math.abs(to - from) <= near) return to;
      moving = true;
      return from + (to - from) * step;
    };
    open = approach(open, wanted, 0.005);
    let lead: { readonly x: number; readonly y: number } = aim;
    for (const drop of drops) {
      drop.x = approach(drop.x, lead.x, 0.1);
      drop.y = approach(drop.y, lead.y, 0.1);
      lead = drop;
    }
    last = now;
    const size = Number.parseFloat(style.getPropertyValue("--sui-liquid-reveal-size")) * open;
    const path = size > 0 ? outline(drops, size) : "";
    // An empty path() is invalid, and an invalid clip-path shows the whole layer.
    if (path === "") layer.style.removeProperty("--sui-liquid-reveal-path");
    else layer.style.setProperty("--sui-liquid-reveal-path", `path("${path}")`);
    frame = moving ? view.requestAnimationFrame(tick) : 0;
    if (!moving) last = 0;
  };
  const run = (): void => {
    if (frame === 0) frame = view.requestAnimationFrame(tick);
  };

  const disposers = [
    addDomEvent(node, "pointermove", (event) => {
      const box = layer.getBoundingClientRect();
      aim.x = event.clientX - box.left;
      aim.y = event.clientY - box.top;
      if (open === 0) for (const drop of drops) Object.assign(drop, aim);
      run();
    }),
    addDomEvent(node, "pointerleave", run),
    addDomEvent(node, "focusin", run),
  ];
  return () => {
    view.cancelAnimationFrame(frame);
    for (const dispose of disposers) dispose();
    stop?.();
    layer.style.removeProperty("--sui-liquid-reveal-path");
  };
};
