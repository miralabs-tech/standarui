import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import { stackedCards } from "../../src/site/stacked-cards";
import "../../src/site/stacked-cards.css";

declare module "vitest/browser" {
  interface BrowserCommands {
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
    emulatePrint: (media: "print" | null) => Promise<void>;
  }
}

const cleanups: VoidFunction[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
  for (const node of document.head.querySelectorAll("style[data-test]")) node.remove();
  await commands.emulateReducedMotion(null);
  await commands.emulatePrint(null);
});

const frames = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

const BEFORE = 100;
const GAP = 30;
const TOP = 40;

function card(height: number): HTMLElement {
  const item = document.createElement("li");
  item.style.cssText = `height: ${height}px; flex: none; background: white`;
  return item;
}

function scene(heights: readonly number[] = [200, 260, 220]): {
  scroller: HTMLElement;
  list: HTMLElement;
  cards: HTMLElement[];
  dispose: VoidFunction;
} {
  const view = window.innerHeight;
  const scroller = document.createElement("div");
  scroller.style.cssText = `position: fixed; inset: 0 0 auto 0; height: ${view}px; overflow: auto`;
  const before = document.createElement("div");
  before.style.height = `${BEFORE}px`;
  const list = document.createElement("ol");
  list.style.cssText = `display: flex; flex-direction: column; row-gap: ${GAP}px; margin: 0; padding: 0; list-style: none`;
  const cards = heights.map(card);
  list.append(...cards);
  const after = document.createElement("div");
  after.style.height = `${view * 2}px`;
  scroller.append(before, list, after);
  document.body.append(scroller);
  const dispose = stackedCards(list) as VoidFunction;
  cleanups.push(dispose);
  return { scroller, list, cards, dispose };
}

const at = <T>(items: readonly T[], index: number): T => items[index] as T;

const scale = (node: HTMLElement): number => {
  const value = getComputedStyle(node).scale;
  return value === "none" ? 1 : Number.parseFloat(value);
};

const top = (node: HTMLElement): number => {
  const box = node.getBoundingClientRect();
  return box.top + box.height / 2 - node.offsetHeight / 2;
};

const places = (cards: readonly HTMLElement[]): number[][] =>
  cards.map((node) =>
    ["start", "end"].map((key) =>
      Number.parseFloat(node.style.getPropertyValue(`--sui-stacked-cards-${key}`)),
    ),
  );

const second = BEFORE + 200 + GAP;

async function scrollTo(scroller: HTMLElement, position: number): Promise<void> {
  scroller.scrollTop = position;
  await frames();
}

function css(text: string): void {
  const style = document.createElement("style");
  style.dataset.test = "";
  style.textContent = text;
  document.head.append(style);
}

describe("stacked-cards", () => {
  it("keeps a card at the top while the next one covers it, and shrinks only that one", async () => {
    const { scroller, cards } = scene();
    const [first, next, last] = [at(cards, 0), at(cards, 1), at(cards, 2)];
    const start = BEFORE - TOP;
    const end = second - TOP;

    await scrollTo(scroller, start);
    expect(top(first)).toBeCloseTo(TOP, 0);
    expect(scale(first)).toBeCloseTo(1, 2);

    await scrollTo(scroller, (start + end) / 2);
    expect(top(first)).toBeCloseTo(TOP, 0);
    expect(top(next)).toBeLessThan(TOP + 200);
    expect(scale(first)).toBeCloseTo(0.95, 2);
    expect(scale(next)).toBe(1);
    expect(scale(last)).toBe(1);

    await scrollTo(scroller, end);
    expect(top(first)).toBeCloseTo(TOP, 0);
    expect(top(next)).toBeCloseTo(TOP, 0);
    expect(scale(first)).toBeCloseTo(0.9, 2);
    expect(scale(next)).toBeCloseTo(1, 2);
  });

  it("never shrinks the last card", async () => {
    const { scroller, cards } = scene();
    const last = at(cards, 2);
    for (const position of [second + 260 + GAP - TOP, scroller.scrollHeight]) {
      await scrollTo(scroller, position);
      expect(scale(last)).toBe(1);
    }
    expect(last.getAnimations()).toHaveLength(0);
  });

  it("shows a card taller than the viewport to its end before it stays", async () => {
    const height = window.innerHeight + 300;
    const { scroller, cards } = scene([height, 200, 220]);
    const tall = at(cards, 0);
    await scrollTo(scroller, BEFORE + 300);
    expect(tall.getBoundingClientRect().bottom).toBeCloseTo(window.innerHeight, 0);
    expect(scale(tall)).toBeCloseTo(1, 2);
    await scrollTo(scroller, BEFORE + 360);
    expect(top(tall)).toBeCloseTo(-300 - GAP, 0);
  });

  it.each(["static", "relative"])(
    "finds the places in a %s list with margins, a border and a padding",
    async (position) => {
      const { scroller, list, cards, dispose } = scene();
      dispose();
      list.style.cssText = `position: ${position}; margin: 0; padding: 12px; border: 5px solid; list-style: none`;
      for (const node of cards) node.style.margin = "20px 0";
      cleanups.push(stackedCards(list) as VoidFunction);
      expect(places(cards)).toEqual([
        [37, 257],
        [257, 537],
        [537, 757],
      ]);
      await scrollTo(scroller, BEFORE + 37 - TOP + 50);
      expect(top(at(cards, 0))).toBeCloseTo(TOP, 0);
    },
  );

  it("measures again when a card is added, removed or resized", async () => {
    const { list, cards } = scene();
    expect(places(cards)).toEqual([
      [0, 230],
      [230, 520],
      [520, 740],
    ]);

    list.append(card(100));
    await frames();
    expect(places(Array.from(list.children) as HTMLElement[])).toEqual([
      [0, 230],
      [230, 520],
      [520, 770],
      [770, 870],
    ]);

    at(cards, 1).remove();
    await frames();
    expect(places(Array.from(list.children) as HTMLElement[])).toEqual([
      [0, 230],
      [230, 480],
      [480, 580],
    ]);

    at(cards, 0).style.height = "300px";
    await frames();
    expect(places(Array.from(list.children) as HTMLElement[])).toEqual([
      [0, 330],
      [330, 580],
      [580, 680],
    ]);
  });

  it("is tuned by the top and scale variables", async () => {
    const { scroller, list, cards } = scene();
    list.style.setProperty("--sui-stacked-cards-top", "100px");
    list.style.setProperty("--sui-stacked-cards-scale", "0.5");
    await scrollTo(scroller, second - 100);
    expect(top(at(cards, 0))).toBeCloseTo(100, 0);
    expect(scale(at(cards, 0))).toBeCloseTo(0.5, 2);
  });

  it("still stacks and never shrinks under data-motion, and a nested full turns it back on", async () => {
    const { scroller, list, cards } = scene();
    scroller.setAttribute("data-motion", "reduced");
    await scrollTo(scroller, second - TOP);
    expect(top(at(cards, 0))).toBeCloseTo(TOP, 0);
    expect(scale(at(cards, 0))).toBe(1);
    list.setAttribute("data-motion", "full");
    await frames();
    expect(scale(at(cards, 0))).toBeCloseTo(0.9, 2);
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const { scroller, cards } = scene();
    await scrollTo(scroller, second - TOP);
    expect(top(at(cards, 0))).toBeCloseTo(TOP, 0);
    expect(scale(at(cards, 0))).toBe(1);
    scroller.setAttribute("data-motion", "full");
    await frames();
    expect(scale(at(cards, 0))).toBeCloseTo(0.9, 2);
  });

  it("neither sticks nor shrinks in print", async () => {
    const { scroller, cards } = scene();
    await commands.emulatePrint("print");
    await scrollTo(scroller, second - TOP);
    expect(getComputedStyle(at(cards, 0)).position).toBe("static");
    expect(scale(at(cards, 0))).toBe(1);
  });

  it.each([
    ["a short card", 200, "start"],
    ["the top of a tall card", window.innerHeight + 300, "start"],
    ["the bottom of a tall card", window.innerHeight + 300, "end"],
  ])("uncovers a control focused by keyboard in %s", async (_name, height, edge) => {
    const { scroller, cards } = scene([height, 200, 220]);
    const covered = at(cards, 0);
    const button = document.createElement("button");
    button.textContent = "Open";
    button.style.display = "block";
    if (edge === "end") button.style.marginTop = `${height - 30}px`;
    button.style.height = "30px";
    covered.append(button);
    await scrollTo(scroller, BEFORE + height + GAP - TOP);
    button.focus({ focusVisible: true } as FocusOptions);
    await frames();
    const box = button.getBoundingClientRect();
    expect(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)).toBe(
      button,
    );
  });

  it("leaves nothing behind once cleaned up", () => {
    const { list, cards, dispose } = scene();
    dispose();
    expect(list.hasAttribute("data-stacked-cards")).toBe(false);
    for (const node of cards) {
      expect(node.style.getPropertyValue("--sui-stacked-cards-start")).toBe("");
      expect(node.style.getPropertyValue("--sui-stacked-cards-end")).toBe("");
    }
  });

  it("loses to an unlayered app rule", () => {
    const { cards } = scene();
    css("[data-stacked-cards] > * { position: static; }");
    expect(getComputedStyle(at(cards, 0)).position).toBe("static");
  });

  it("does not throw on a list with no child", () => {
    expect(() => scene([])).not.toThrow();
  });
});
