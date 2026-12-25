/**
 * Body scroll lock without the jump.
 *
 * Hiding the overflow removes the scrollbar, the viewport gets wider, and the
 * whole page shifts sideways behind the dialog. The width it took is given back
 * as padding, and published as `--sui-scrollbar-width` so a fixed header can
 * compensate too.
 *
 * The page scrolls by the overflow of `body`, unless `html` sets its own. `body`
 * is then hidden only when it already scrolls by itself: hiding it otherwise makes
 * it a scroll container, and every sticky element of the page jumps.
 *
 * Counted per document: a popover inside a dialog inside a drawer locks three
 * times and must unlock once, at the end.
 */

const counts = new WeakMap<Document, number>();
const restores = new WeakMap<Document, VoidFunction>();

const NOOP: VoidFunction = () => {};

function hideOverflow({ style }: HTMLElement): VoidFunction {
  const { overflowX, overflowY } = style;
  style.overflow = "hidden";
  return () => {
    style.overflowX = overflowX;
    style.overflowY = overflowY;
  };
}

function applyLock(doc: Document): VoidFunction {
  const win = doc.defaultView;
  const body = doc.body;
  const root = doc.documentElement;
  if (win === null) return NOOP;

  const scrollbarWidth = win.innerWidth - root.clientWidth;
  const previousPadding = body.style.paddingRight;
  const previousProperty = root.style.getPropertyValue("--sui-scrollbar-width");
  const { overflow, paddingRight } = win.getComputedStyle(body);
  const rootScrolls = win.getComputedStyle(root).overflow !== "visible";
  const bodyScrolls = !rootScrolls || /auto|scroll|hidden/.test(overflow);

  root.style.setProperty("--sui-scrollbar-width", `${scrollbarWidth}px`);
  const showRoot = rootScrolls ? hideOverflow(root) : NOOP;
  const showBody = bodyScrolls ? hideOverflow(body) : NOOP;
  if (scrollbarWidth > 0) {
    body.style.paddingRight = `calc(${paddingRight} + ${scrollbarWidth}px)`;
  }

  return () => {
    showBody();
    showRoot();
    body.style.paddingRight = previousPadding;
    if (previousProperty === "") root.style.removeProperty("--sui-scrollbar-width");
    else root.style.setProperty("--sui-scrollbar-width", previousProperty);
  };
}

export function lockScroll(doc: Document | null | undefined): VoidFunction {
  if (doc === null || doc === undefined) return NOOP;

  const count = counts.get(doc) ?? 0;
  if (count === 0) restores.set(doc, applyLock(doc));
  counts.set(doc, count + 1);

  let released = false;
  return () => {
    // Idempotent: an effect torn down twice must not unlock somebody else's lock.
    if (released) return;
    released = true;
    const current = (counts.get(doc) ?? 1) - 1;
    if (current > 0) {
      counts.set(doc, current);
      return;
    }
    counts.delete(doc);
    restores.get(doc)?.();
    restores.delete(doc);
  };
}

export function isScrollLocked(doc: Document): boolean {
  return (counts.get(doc) ?? 0) > 0;
}
