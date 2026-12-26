import { measureIndicator } from "../utils/indicator-rect";

export interface SelectionIndicatorSelectors {
  readonly container: string;
  readonly item: string;
  readonly selected: string;
}

const NOOP: VoidFunction = () => {};

const OFFSET = "--sui-indicator-offset";

const SIZE = "--sui-indicator-size";

const RAPID = 150;

const FOLD = '[data-part~="collapsible:content"]';

const ATTRIBUTES = [
  "aria-current",
  "aria-selected",
  "class",
  "data-state",
  "hidden",
  "style",
] as const;

function layoutTop(node: HTMLElement): number {
  let top = node.offsetTop;
  let parent = node.offsetParent as HTMLElement | null;
  while (parent !== null) {
    top += parent.offsetTop + parent.clientTop;
    parent = parent.offsetParent as HTMLElement | null;
  }
  return top;
}

export function trackSelectionIndicator(
  container: HTMLElement | null | undefined,
  indicator: HTMLElement | null | undefined,
  selectors: SelectionIndicatorSelectors,
): VoidFunction {
  if (container == null || indicator == null) return NOOP;
  const win = container.ownerDocument.defaultView;
  if (win === null) return NOOP;

  const rendered = (item: HTMLElement): boolean => {
    if (item.getClientRects().length === 0) return false;
    const box = item.getBoundingClientRect();
    let fold = item.closest(FOLD);
    while (fold !== null && container.contains(fold)) {
      if (fold.getAttribute("data-state") === "closed") return false;
      if (fold !== container) {
        const edge = fold.getBoundingClientRect();
        if (box.top < edge.top - 0.5 || box.bottom > edge.bottom + 0.5) return false;
      }
      fold = fold.parentElement?.closest(FOLD) ?? null;
    }
    return true;
  };

  const find = (): HTMLElement | null => {
    for (const item of container.querySelectorAll<HTMLElement>(selectors.selected)) {
      if (item.closest(selectors.container) === container && rendered(item)) return item;
    }
    return null;
  };

  const read = (item: HTMLElement): { offset: number; size: number } =>
    measureIndicator(container, item, (node) => win.getComputedStyle(node), {
      orientation: "vertical",
      dir: "ltr",
    }) ?? {
      offset: layoutTop(item) - layoutTop(container) - container.clientTop,
      size: item.offsetHeight,
    };

  let current: HTMLElement | null = null;
  let offset = 0;
  let size = 0;
  let changedAt = Number.NEGATIVE_INFINITY;
  let disposed = false;

  let resize: ResizeObserver | null = null;
  let observed = new Set<Element>();
  // Only the difference: observing again a node that already was reports it anew, and
  // from inside a resize the engine cannot deliver that and raises an error instead.
  const observeSizes = (): void => {
    if (resize === null) return;
    const next = new Set<Element>([container, ...container.querySelectorAll(FOLD)]);
    for (const child of container.children) {
      if (child !== indicator) next.add(child);
    }
    if (current !== null) next.add(current);
    for (const node of observed) if (!next.has(node)) resize.unobserve(node);
    for (const node of next) if (!observed.has(node)) resize.observe(node);
    observed = next;
  };

  const sync = (structural = false): void => {
    if (disposed) return;
    const item = find();
    if (item === null) {
      current = null;
      if (!indicator.hidden) indicator.hidden = true;
      return;
    }

    const next = read(item);
    const previous = current;
    let immediate = true;
    if (previous !== null && previous !== item) {
      const now = win.performance.now();
      immediate = structural || !previous.isConnected || now - changedAt < RAPID;
      changedAt = now;
    } else if (
      previous === item &&
      Math.abs(next.offset - offset) < 1 &&
      Math.abs(next.size - size) < 1
    ) {
      return;
    }

    current = item;
    offset = next.offset;
    size = next.size;
    indicator.toggleAttribute("data-immediate", immediate);
    container.style.setProperty(OFFSET, `${offset}px`);
    container.style.setProperty(SIZE, `${size}px`);
    if (indicator.hidden) indicator.hidden = false;
    if (previous !== item) observeSizes();
  };

  const holdsItem = (node: Node): boolean =>
    node instanceof win.Element &&
    (node.matches(selectors.item) || node.querySelector(selectors.item) !== null);

  const mutations = new win.MutationObserver((records) => {
    let structural = false;
    let children = false;
    for (const record of records) {
      if (record.type !== "childList") continue;
      children = true;
      structural ||= [...record.addedNodes, ...record.removedNodes].some(holdsItem);
    }
    if (children) observeSizes();
    sync(structural);
  });
  mutations.observe(container, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [...ATTRIBUTES],
  });

  if ("ResizeObserver" in win) resize = new win.ResizeObserver(() => sync());

  const fonts = container.ownerDocument.fonts;
  const onFonts = (): void => sync();
  fonts?.addEventListener("loadingdone", onFonts);
  void fonts?.ready.then(onFonts);

  sync();
  observeSizes();

  return () => {
    disposed = true;
    mutations.disconnect();
    resize?.disconnect();
    fonts?.removeEventListener("loadingdone", onFonts);
    indicator.hidden = true;
    indicator.setAttribute("data-immediate", "");
    container.style.removeProperty(OFFSET);
    container.style.removeProperty(SIZE);
  };
}
