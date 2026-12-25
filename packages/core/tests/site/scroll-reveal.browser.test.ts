import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import "../../src/site/scroll-reveal.css";

declare module "vitest/browser" {
  interface BrowserCommands {
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
    emulatePrint: (media: "print" | null) => Promise<void>;
  }
}

afterEach(async () => {
  document.body.replaceChildren();
  for (const node of document.head.querySelectorAll("style[data-test]")) node.remove();
  await commands.emulateReducedMotion(null);
  await commands.emulatePrint(null);
});

const frames = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

function scene(height = 100): { scroller: HTMLElement; node: HTMLElement } {
  const view = window.innerHeight;
  const scroller = document.createElement("div");
  scroller.style.cssText = `position: fixed; inset: 0 0 auto 0; height: ${view}px; overflow: auto`;
  const before = document.createElement("div");
  before.style.height = `${view}px`;
  const node = document.createElement("div");
  node.setAttribute("data-scroll-reveal", "");
  node.style.height = `${height}px`;
  const after = document.createElement("div");
  after.style.height = `${view * 2}px`;
  scroller.append(before, node, after);
  document.body.append(scroller);
  return { scroller, node };
}

async function state(node: HTMLElement): Promise<{ opacity: number; rise: number }> {
  await frames();
  const style = getComputedStyle(node);
  return {
    opacity: Number(style.opacity),
    rise: Number.parseFloat(style.translate.split(" ")[1] ?? "0"),
  };
}

function css(text: string): void {
  const style = document.createElement("style");
  style.dataset.test = "";
  style.textContent = text;
  document.head.append(style);
}

const shown = { opacity: 1, rise: 0 };
const hidden = { opacity: 0, rise: 24 };

describe("scroll-reveal", () => {
  it("is hidden before entry, half way at half entry and final once in", async () => {
    const { scroller, node } = scene();
    expect(await state(node)).toEqual(hidden);
    scroller.scrollTop = 50;
    const half = await state(node);
    expect(half.opacity).toBeCloseTo(0.5, 1);
    expect(half.rise).toBeCloseTo(12, 0);
    scroller.scrollTop = 100;
    expect(await state(node)).toEqual(shown);
  });

  it("leaves no animation in effect past the end", async () => {
    const { scroller, node } = scene();
    scroller.scrollTop = 150;
    expect(await state(node)).toEqual(shown);
    expect(node.getAnimations()[0]?.effect?.getComputedTiming().progress ?? null).toBeNull();
  });

  it("is tuned by the distance variable", async () => {
    const { node } = scene();
    node.style.setProperty("--sui-scroll-reveal-distance", "60px");
    expect(await state(node)).toEqual({ opacity: 0, rise: 60 });
  });

  it("gives the final state under data-motion, and a nested full turns it back on", async () => {
    const { scroller, node } = scene();
    scroller.setAttribute("data-motion", "reduced");
    expect(await state(node)).toEqual(shown);
    node.setAttribute("data-motion", "full");
    expect(await state(node)).toEqual(hidden);
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const { scroller, node } = scene();
    expect(await state(node)).toEqual(shown);
    scroller.setAttribute("data-motion", "full");
    expect(await state(node)).toEqual(hidden);
  });

  it("is opaque after 40% of the viewport when it is taller than it", async () => {
    const { scroller, node } = scene(window.innerHeight * 2);
    scroller.scrollTop = Math.ceil(window.innerHeight * 0.4) + 1;
    expect(await state(node)).toEqual(shown);
  });

  it("is fully visible while it holds the focus", async () => {
    const { node } = scene();
    const button = document.createElement("button");
    node.append(button);
    expect((await state(node)).opacity).toBe(0);
    button.focus({ preventScroll: true });
    const focused = await state(node);
    expect(focused.opacity).toBe(1);
    expect(getComputedStyle(node).translate).toBe("none");
  });

  it("is shown in print, under data-motion full too", async () => {
    const { scroller, node } = scene();
    scroller.setAttribute("data-motion", "full");
    node.setAttribute("data-motion", "full");
    await commands.emulatePrint("print");
    expect(await state(node)).toEqual(shown);
  });

  it("loses to an unlayered app rule", async () => {
    const { node } = scene();
    css("[data-scroll-reveal] { animation: none; }");
    expect((await state(node)).opacity).toBe(1);
  });
});
