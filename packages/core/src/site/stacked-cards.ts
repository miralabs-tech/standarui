import { addDomEvent } from "../dom/event";
import type { Effect } from "../types";

export interface StackedCardsCssVars {
  // --- written ---
  /** On each card: where its place starts in the list. */
  "--sui-stacked-cards-start": "<length>";
  /** On each card: where the place of the next one starts. */
  "--sui-stacked-cards-end": "<length>";
}

// A stuck card's offsets say where the scroll put it, not its place.
function inFlow(cards: readonly HTMLElement[], run: () => void, extra = ""): void {
  const kept = cards.map((card) => [card, card.style.cssText] as const);
  for (const card of cards) card.style.cssText += `;position:relative;top:0;${extra}`;
  run();
  for (const [card, text] of kept) card.style.cssText = text;
}

export const stackedCards: Effect = (node) => {
  const view = node?.ownerDocument.defaultView;
  if (!node || !view) return undefined;
  const doc = node.ownerDocument;
  const cards = (): HTMLElement[] => Array.from(node.children) as HTMLElement[];

  const measure = (): void => {
    const list = cards();
    const first = list[0];
    if (!first) return;
    let places: { card: HTMLElement; start: number; height: number }[] = [];
    inFlow(list, () => {
      const base = first.offsetParent === node ? -node.clientTop : node.offsetTop;
      places = list.map((card) => ({
        card,
        start: card.offsetTop - base,
        height: card.offsetHeight,
      }));
    });
    places.forEach(({ card, start, height }, index) => {
      const end = places[index + 1]?.start ?? start + height;
      card.style.setProperty("--sui-stacked-cards-start", `${start}px`);
      card.style.setProperty("--sui-stacked-cards-end", `${end}px`);
    });
  };

  const resize = new view.ResizeObserver(measure);
  const watch = (): void => {
    resize.disconnect();
    resize.observe(node);
    for (const card of cards()) resize.observe(card);
    measure();
  };
  const mutation = new view.MutationObserver(watch);

  const dispose = addDomEvent(node, "focusin", (event) => {
    const target = event.target as HTMLElement;
    const card = cards().find((entry) => entry.contains(target));
    if (!card || !target.matches(":focus-visible")) return;
    const box = target.getBoundingClientRect();
    const hit = doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (target.contains(hit)) return;
    inFlow(
      [card],
      () => {
        card.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
        target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      },
      "animation:none",
    );
  });

  node.setAttribute("data-stacked-cards", "");
  watch();
  mutation.observe(node, { childList: true });

  return () => {
    resize.disconnect();
    mutation.disconnect();
    dispose();
    node.removeAttribute("data-stacked-cards");
    for (const card of cards()) {
      card.style.removeProperty("--sui-stacked-cards-start");
      card.style.removeProperty("--sui-stacked-cards-end");
    }
  };
};
