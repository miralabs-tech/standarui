import { afterEach, describe, expect, it } from "vitest";
import { commands, page } from "vitest/browser";
import "../../src/site/path-draw.css";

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

const SHAPES = [
  '<line x1="20" y1="20" x2="180" y2="20" pathLength="1" />',
  '<path d="M20 80 C60 20 140 140 180 80" pathLength="1" />',
  '<circle cx="50" cy="50" r="20" pathLength="1" />',
  '<rect x="120" y="40" width="40" height="30" pathLength="1" />',
];

function scene(
  height = 100,
  shapes = SHAPES[0] as string,
  tail = window.innerHeight * 2,
): { scroller: HTMLElement; node: SVGSVGElement; shape: SVGElement } {
  const view = window.innerHeight;
  const scroller = document.createElement("div");
  scroller.style.cssText = `position: fixed; inset: 0 0 auto 0; height: ${view}px; overflow: auto; background: white`;
  const before = document.createElement("div");
  before.style.height = `${view}px`;
  const box = document.createElement("div");
  box.innerHTML = `<svg data-path-draw width="200" height="${height}" fill="none" stroke="black" stroke-width="10" stroke-linecap="round" style="display: block">${shapes}</svg>`;
  const node = box.firstElementChild as SVGSVGElement;
  const after = document.createElement("div");
  after.style.height = `${tail}px`;
  scroller.append(before, node, after);
  document.body.append(scroller);
  return { scroller, node, shape: node.firstElementChild as SVGElement };
}

const end = (height = 100, share = 0.5): number =>
  Math.min(share * (window.innerHeight + height), 0.6 * window.innerHeight);

async function state(shape: SVGElement): Promise<{ dashes: string; offset: number }> {
  await frames();
  const style = getComputedStyle(shape);
  return {
    dashes: style.strokeDasharray.replaceAll("px", "").replaceAll(",", ""),
    offset: Number.parseFloat(style.strokeDashoffset),
  };
}

async function ink(node: Element): Promise<number> {
  await frames();
  const shot = await page.elementLocator(node).screenshot({ base64: true, save: false });
  const bitmap = await createImageBitmap(
    await (await fetch(`data:image/png;base64,${shot}`)).blob(),
  );
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  context.drawImage(bitmap, 0, 0);
  const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
  let dark = 0;
  for (let index = 0; index < data.length; index += 4) if ((data[index] as number) < 200) dark += 1;
  return dark;
}

function css(text: string): void {
  const style = document.createElement("style");
  style.dataset.test = "";
  style.textContent = text;
  document.head.append(style);
}

const hidden = { dashes: "1 1", offset: 1 };
const drawn = { dashes: "none", offset: 0 };
const still = { dashes: "1 0", offset: 0 };

describe("path-draw", () => {
  it("is empty before entry, half way at half range and its own past the end", async () => {
    const { scroller, shape } = scene();
    expect(await state(shape)).toEqual(hidden);
    scroller.scrollTop = end() / 2;
    const half = await state(shape);
    expect(half.offset).toBeCloseTo(0.5, 1);
    scroller.scrollTop = end() + 2;
    expect(await state(shape)).toEqual(drawn);
    expect(shape.getAnimations()[0]?.effect?.getComputedTiming().progress ?? null).toBeNull();
  });

  it("paints nothing before the drawing starts, round caps included", async () => {
    const { node, scroller } = scene(100, SHAPES.join(""));
    scroller.replaceWith(node);
    node.style.background = "white";
    css(
      '[data-path-draw] [pathLength="1"] { animation-timeline: auto; animation-duration: 1s; animation-play-state: paused; }',
    );
    expect(await ink(node)).toBe(0);
    css('[data-path-draw] [pathLength="1"] { animation: none; }');
    expect(await ink(node)).toBeGreaterThan(0);
  });

  it("is complete at the end of the scroll when nothing follows it, focused or not", async () => {
    const { scroller, node, shape } = scene(100, SHAPES[0], 0);
    scroller.scrollTop = scroller.scrollHeight;
    const last = await state(shape);
    expect(last.dashes).toBe("1 1");
    expect(last.offset).toBeCloseTo(0, 2);
    node.setAttribute("tabindex", "0");
    node.focus({ preventScroll: true });
    expect(await state(shape)).toEqual(drawn);
  });

  it("stays a solid line at the end of the scroll, long after it is drawn", async () => {
    const { scroller, shape } = scene();
    scroller.scrollTop = scroller.scrollHeight;
    expect(await state(shape)).toEqual(drawn);
  });

  it("leaves a shape without pathLength alone", async () => {
    const { shape } = scene(100, '<line x1="20" y1="20" x2="180" y2="20" />');
    expect(await state(shape)).toEqual(drawn);
  });

  it("is tuned by the end variable", async () => {
    const { scroller, node, shape } = scene();
    node.style.setProperty("--sui-path-draw-end", "20%");
    scroller.scrollTop = end(100, 0.2) + 2;
    expect(await state(shape)).toEqual(drawn);
  });

  it("is not dashed under data-motion, and a nested full turns it back on", async () => {
    const { scroller, node, shape } = scene();
    scroller.setAttribute("data-motion", "reduced");
    expect(await state(shape)).toEqual(still);
    node.setAttribute("data-motion", "full");
    expect(await state(shape)).toEqual(hidden);
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const { scroller, shape } = scene();
    expect(await state(shape)).toEqual(still);
    scroller.setAttribute("data-motion", "full");
    expect(await state(shape)).toEqual(hidden);
  });

  it("is drawn after 60vh when it is taller than the viewport", async () => {
    const { scroller, shape } = scene(window.innerHeight * 2);
    scroller.scrollTop = Math.ceil(window.innerHeight * 0.6) + 2;
    expect(await state(shape)).toEqual(drawn);
  });

  it("is drawn while it holds the focus", async () => {
    const { node, shape } = scene(
      100,
      '<line x1="20" y1="20" x2="180" y2="20" pathLength="1" /><a href="#x"><text y="60">x</text></a>',
    );
    expect(await state(shape)).toEqual(hidden);
    const link = node.querySelector<SVGAElement>("a") as SVGAElement;
    link.focus({ preventScroll: true });
    expect(document.activeElement).toBe(link);
    expect(await state(shape)).toEqual(drawn);
  });

  it("is not dashed in print, under data-motion full too", async () => {
    const { scroller, node, shape } = scene();
    scroller.setAttribute("data-motion", "full");
    node.setAttribute("data-motion", "full");
    await commands.emulatePrint("print");
    expect(await state(shape)).toEqual(still);
  });

  it("loses to an unlayered app rule", async () => {
    const { shape } = scene();
    css("[data-path-draw] * { animation: none; }");
    expect(await state(shape)).toEqual(drawn);
  });
});
