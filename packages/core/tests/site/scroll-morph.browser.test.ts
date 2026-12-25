import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import "../../src/site/scroll-morph.css";
import { inset } from "./inset";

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

function scene(
  height = 100,
  tail = window.innerHeight * 2,
): { scroller: HTMLElement; node: HTMLElement } {
  const view = window.innerHeight;
  const scroller = document.createElement("div");
  scroller.style.cssText = `position: fixed; inset: 0 0 auto 0; height: ${view}px; overflow: auto`;
  const before = document.createElement("div");
  before.style.height = `${view}px`;
  const node = document.createElement("div");
  node.setAttribute("data-scroll-morph", "");
  node.style.cssText = `width: 200px; height: ${height}px`;
  const after = document.createElement("div");
  after.style.height = `${tail}px`;
  scroller.append(before, node, after);
  document.body.append(scroller);
  return { scroller, node };
}

const end = (height = 100): number =>
  Math.min(0.5 * (window.innerHeight + height), 0.6 * window.innerHeight);

async function state(
  node: HTMLElement,
): Promise<{ scale: number; clip: ReturnType<typeof inset> }> {
  await frames();
  const { scale } = getComputedStyle(node);
  return { scale: scale === "none" ? 1 : Number.parseFloat(scale), clip: inset(node) };
}

function css(text: string): void {
  const style = document.createElement("style");
  style.dataset.test = "";
  style.textContent = text;
  document.head.append(style);
}

const flush = { top: 0, right: 0, bottom: 0, left: 0 };
const small = { scale: 0.8, clip: { ...flush, radius: 32 } };
const natural = { scale: 1, clip: "none" };
const still = { scale: 1, clip: { top: -32, right: -32, bottom: -32, left: -32, radius: 0 } };

describe("scroll-morph", () => {
  it("starts small and round, is half way at half range and natural past the end", async () => {
    const { scroller, node } = scene();
    expect(await state(node)).toEqual(small);
    scroller.scrollTop = end() / 2;
    const half = await state(node);
    expect(half.scale).toBeCloseTo(0.9, 1);
    expect(half.clip).not.toBe("none");
    if (half.clip !== "none") expect(Math.abs(half.clip.radius - 16)).toBeLessThanOrEqual(1);
    scroller.scrollTop = end() + 2;
    expect(await state(node)).toEqual(natural);
    expect(node.getAnimations()[0]?.effect?.getComputedTiming().progress ?? null).toBeNull();
  });

  it("reaches its full shape at the end of the scroll when nothing follows it", async () => {
    const { scroller, node } = scene(100, 0);
    scroller.scrollTop = scroller.scrollHeight;
    const last = await state(node);
    expect(last.scale).toBeCloseTo(1, 2);
    expect(last.clip).toEqual(still.clip);
  });

  it("keeps its shadow uncut at the end of the scroll, long after it has grown", async () => {
    const { scroller, node } = scene();
    scroller.scrollTop = scroller.scrollHeight;
    const later = await state(node);
    expect(later.scale).toBe(1);
    expect(["none", still.clip]).toContainEqual(later.clip);
  });

  it("is tuned by the scale variable", async () => {
    const { node } = scene();
    node.style.setProperty("--sui-scroll-morph-scale", "0.5");
    expect((await state(node)).scale).toBe(0.5);
  });

  it("is tuned by the radius variable", async () => {
    const { node } = scene();
    node.style.setProperty("--sui-scroll-morph-radius", "8px");
    expect((await state(node)).clip).toEqual({ ...flush, radius: 8 });
  });

  it("neither scales nor clips under data-motion, and a nested full turns it back on", async () => {
    const { scroller, node } = scene();
    scroller.setAttribute("data-motion", "reduced");
    expect(await state(node)).toEqual(still);
    node.setAttribute("data-motion", "full");
    expect(await state(node)).toEqual(small);
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const { scroller, node } = scene();
    expect(await state(node)).toEqual(still);
    scroller.setAttribute("data-motion", "full");
    expect(await state(node)).toEqual(small);
  });

  it("is natural after 60vh when it is taller than the viewport", async () => {
    const { scroller, node } = scene(window.innerHeight * 2);
    scroller.scrollTop = Math.ceil(window.innerHeight * 0.6) + 2;
    expect(await state(node)).toEqual(natural);
  });

  it("is natural while it holds the focus", async () => {
    const { node } = scene();
    const button = document.createElement("button");
    node.append(button);
    expect(await state(node)).toEqual(small);
    button.focus({ preventScroll: true });
    expect(await state(node)).toEqual(natural);
  });

  it("is neither scaled nor clipped in print, under data-motion full too", async () => {
    const { scroller, node } = scene();
    scroller.setAttribute("data-motion", "full");
    node.setAttribute("data-motion", "full");
    await commands.emulatePrint("print");
    expect(await state(node)).toEqual(still);
  });

  it("loses to an unlayered app rule", async () => {
    const { node } = scene();
    css("[data-scroll-morph] { animation: none; }");
    expect(await state(node)).toEqual(natural);
  });
});
