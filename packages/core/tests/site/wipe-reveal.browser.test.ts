import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import "../../src/site/wipe-reveal.css";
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
  direction = "",
  height = 100,
  tail = window.innerHeight * 2,
): { scroller: HTMLElement; node: HTMLElement } {
  const view = window.innerHeight;
  const scroller = document.createElement("div");
  scroller.style.cssText = `position: fixed; inset: 0 0 auto 0; height: ${view}px; overflow: auto`;
  const before = document.createElement("div");
  before.style.height = `${view}px`;
  const node = document.createElement("div");
  node.setAttribute("data-wipe-reveal", direction);
  node.style.cssText = `width: 200px; height: ${height}px`;
  const after = document.createElement("div");
  after.style.height = `${tail}px`;
  scroller.append(before, node, after);
  document.body.append(scroller);
  return { scroller, node };
}

const end = (height = 100, share = 0.4): number =>
  Math.min(share * (window.innerHeight + height), 0.6 * window.innerHeight);

async function state(node: HTMLElement): Promise<ReturnType<typeof inset>> {
  await frames();
  return inset(node);
}

function css(text: string): void {
  const style = document.createElement("style");
  style.dataset.test = "";
  style.textContent = text;
  document.head.append(style);
}

const edges = { top: -32, right: -32, bottom: -32, left: -32, radius: 0 };

const directions = [
  ["", "bottom", 100],
  ["down", "bottom", 100],
  ["up", "top", 100],
  ["left", "left", 200],
  ["right", "right", 200],
] as const;

describe("wipe-reveal", () => {
  it.each(directions)("'%s' starts covered from the %s", async (direction, side, size) => {
    const { scroller, node } = scene(direction);
    expect(await state(node)).toEqual({ ...edges, [side]: size });
    scroller.scrollTop = end() / 2;
    const half = await state(node);
    expect(half).not.toBe("none");
    if (half !== "none") expect(Math.abs(half[side] - (size - 32) / 2)).toBeLessThanOrEqual(2);
    scroller.scrollTop = end() + 2;
    expect(await state(node)).toBe("none");
    expect(node.getAnimations()[0]?.effect?.getComputedTiming().progress ?? null).toBeNull();
  });

  it("is uncovered at the end of the scroll when nothing follows it", async () => {
    const { scroller, node } = scene("", 100, 0);
    scroller.scrollTop = scroller.scrollHeight;
    expect(await state(node)).toEqual(edges);
  });

  it("keeps its shadow uncut at the end of the scroll, long after it is uncovered", async () => {
    const { scroller, node } = scene();
    scroller.scrollTop = scroller.scrollHeight;
    expect(["none", edges]).toContainEqual(await state(node));
  });

  it("is tuned by the end variable", async () => {
    const { scroller, node } = scene();
    node.style.setProperty("--sui-wipe-reveal-end", "20%");
    scroller.scrollTop = end(100, 0.2) + 2;
    expect(await state(node)).toBe("none");
  });

  it("clips nothing under data-motion, and a nested full turns it back on", async () => {
    const { scroller, node } = scene();
    scroller.setAttribute("data-motion", "reduced");
    expect(await state(node)).toEqual(edges);
    node.setAttribute("data-motion", "full");
    expect(await state(node)).toEqual({ ...edges, bottom: 100 });
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const { scroller, node } = scene();
    expect(await state(node)).toEqual(edges);
    scroller.setAttribute("data-motion", "full");
    expect(await state(node)).toEqual({ ...edges, bottom: 100 });
  });

  it("is uncovered after 60vh when it is taller than the viewport", async () => {
    const height = window.innerHeight * 2;
    const { scroller, node } = scene("up", height);
    scroller.scrollTop = Math.ceil(window.innerHeight * 0.6) + 2;
    expect(await state(node)).toBe("none");
  });

  it("is uncovered while it holds the focus", async () => {
    const { node } = scene();
    const button = document.createElement("button");
    node.append(button);
    expect(await state(node)).not.toBe("none");
    button.focus({ preventScroll: true });
    expect(await state(node)).toBe("none");
  });

  it("is not clipped in print, under data-motion full too", async () => {
    const { scroller, node } = scene();
    scroller.setAttribute("data-motion", "full");
    node.setAttribute("data-motion", "full");
    await commands.emulatePrint("print");
    expect(await state(node)).toEqual(edges);
  });

  it("loses to an unlayered app rule", async () => {
    const { node } = scene();
    css("[data-wipe-reveal] { animation: none; }");
    expect(await state(node)).toBe("none");
  });
});
