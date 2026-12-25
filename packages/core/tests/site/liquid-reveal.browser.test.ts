import { afterEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { liquidReveal } from "../../src/site/liquid-reveal";
import "../../src/site/liquid-reveal.css";

declare module "vitest/browser" {
  interface BrowserCommands {
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
    emulatePrint: (media: "print" | null) => Promise<void>;
  }
}

const cleanups: VoidFunction[] = [];
const nativeFrame = window.requestAnimationFrame.bind(window);

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  for (const node of document.head.querySelectorAll("style[data-test]")) node.remove();
  await commands.emulateReducedMotion(null);
  await commands.emulatePrint(null);
});

function button(text: string, left: number, top: number): HTMLButtonElement {
  const node = document.createElement("button");
  node.textContent = text;
  node.style.cssText = `display: block; width: 80px; height: 30px; margin: ${top}px 0 0 ${left}px`;
  return node;
}

function scene({ install = true } = {}) {
  const wrapper = document.createElement("div");
  const host = document.createElement("div");
  host.style.cssText = "width: 400px; height: 300px; overflow: hidden";
  const below = button("Below", 10, 10);
  const layer = document.createElement("div");
  layer.setAttribute("data-liquid-reveal", "");
  layer.style.background = "white";
  const above = button("Above", 20, 240);
  layer.append(above);
  host.append("Content", below, layer);
  wrapper.append(host);
  document.body.append(wrapper);
  const frames = vi.spyOn(window, "requestAnimationFrame");
  const dispose = install ? (liquidReveal(host) as VoidFunction) : () => {};
  cleanups.push(dispose);
  return { wrapper, host, layer, below, above, frames, dispose };
}

type Scene = ReturnType<typeof scene>;

const clip = (layer: HTMLElement): string => getComputedStyle(layer).clipPath;

const written = (layer: HTMLElement): string =>
  layer.style.getPropertyValue("--sui-liquid-reveal-path");

const frame = (): Promise<number> => new Promise((resolve) => nativeFrame(resolve));

async function settle({ layer, frames }: Scene, each?: () => void): Promise<void> {
  for (let count = 0; count < 600; count += 1) {
    const asked = frames.mock.calls.length;
    await frame();
    await frame();
    each?.();
    if (frames.mock.calls.length === asked) return;
  }
  throw new Error(`still moving: ${clip(layer)}`);
}

interface Outline {
  readonly loops: readonly string[];
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

function outlineOf(layer: HTMLElement): Outline {
  const value = clip(layer);
  expect(value).toMatch(/^path\("/);
  const data = value.slice(value.indexOf('"') + 1, value.lastIndexOf('"'));
  const loops = data.split(/(?=M)/);
  const numbers = (data.match(/-?\d+(\.\d+)?(e[-+]?\d+)?/g) ?? []).map(Number);
  const xs = numbers.filter((_, index) => index % 2 === 0);
  const ys = numbers.filter((_, index) => index % 2 === 1);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  return { loops, left, right, top, bottom, width: right - left, height: bottom - top };
}

function expectDisc(layer: HTMLElement, x: number, y: number, size: number): void {
  const outline = outlineOf(layer);
  expect(outline.loops).toHaveLength(1);
  for (const [actual, wanted] of [
    [outline.left, x - size],
    [outline.right, x + size],
    [outline.top, y - size],
    [outline.bottom, y + size],
  ] as const) {
    expect(Math.abs(actual - wanted)).toBeLessThanOrEqual(1);
  }
}

function hit(host: HTMLElement, x: number, y: number): Element | null {
  const box = host.getBoundingClientRect();
  return document.elementFromPoint(box.left + x, box.top + y);
}

function pointer(host: HTMLElement, clientX: number, clientY: number): void {
  host.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX, clientY }));
}

function move(host: HTMLElement, x: number, y: number): void {
  const box = host.getBoundingClientRect();
  pointer(host, box.left + x, box.top + y);
}

function leave(host: HTMLElement): void {
  host.dispatchEvent(new PointerEvent("pointerleave"));
}

function focusByKeyboard(node: HTMLElement): void {
  node.focus({ focusVisible: true } as FocusOptions);
}

function css(text: string): void {
  const style = document.createElement("style");
  style.dataset.test = "";
  style.textContent = text;
  document.head.append(style);
}

function mediaRules(rules: CSSRuleList): CSSMediaRule[] {
  return Array.from(rules).flatMap((rule) => [
    ...(rule instanceof CSSMediaRule ? [rule] : []),
    ...("cssRules" in rule ? mediaRules(rule.cssRules as CSSRuleList) : []),
  ]);
}

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

describe("liquid-reveal", () => {
  it("lays the layer over the whole host", () => {
    const { host, layer } = scene();
    const [outer, inner] = [host.getBoundingClientRect(), layer.getBoundingClientRect()];
    expect([inner.x, inner.y, inner.width, inner.height]).toEqual([
      outer.x,
      outer.y,
      outer.width,
      outer.height,
    ]);
  });

  it("shows the layer in full without the effect", () => {
    const { host, layer } = scene({ install: false });
    expect(clip(layer)).toBe("none");
    expect(hit(host, 390, 290)).toBe(layer);
    expect(hit(host, 50, 45)).toBe(layer);
  });

  it("is closed once installed and idle, and the content below is hit", () => {
    const { host, layer, below } = scene();
    expect(host.getAttribute("data-spotlight")).toBe("idle");
    expect(clip(layer)).toMatch(/^circle\(0/);
    expect(hit(host, 50, 45)).toBe(below);
    expect(hit(host, 390, 290)).toBe(host);
  });

  it("is a disc of the size under a pointer that rests", async () => {
    const parts = scene();
    const { host, layer } = parts;
    move(host, 150, 130);
    await settle(parts);
    expectDisc(layer, 150, 130, 120);
    expect(hit(host, 265, 130)).toBe(layer);
    expect(hit(host, 275, 130)).toBe(host);
    expect(hit(host, 150, 245)).toBe(layer);
    expect(hit(host, 150, 255)).toBe(host);
  });

  it("stretches along a fast movement and gathers back into the disc", async () => {
    const parts = scene();
    const { host, layer } = parts;
    host.style.setProperty("--sui-liquid-reveal-size", "60px");
    move(host, 80, 150);
    await settle(parts);
    const rest = outlineOf(layer);
    move(host, 320, 150);
    let width = rest.width;
    let height = rest.height;
    await settle(parts, () => {
      const outline = outlineOf(layer);
      width = Math.max(width, outline.width);
      height = Math.max(height, outline.height);
    });
    expect(width).toBeGreaterThan(rest.width + 40);
    expect(height).toBeLessThanOrEqual(rest.height + 1);
    expectDisc(layer, 320, 150, 60);
  });

  it("parts into two drops in a fast jump and is one again at rest", async () => {
    const parts = scene();
    const { host, layer } = parts;
    host.style.setProperty("--sui-liquid-reveal-size", "40px");
    move(host, 50, 150);
    await settle(parts);
    expect(outlineOf(layer).loops).toHaveLength(1);
    move(host, 350, 150);
    let most = 1;
    await settle(parts, () => {
      most = Math.max(most, outlineOf(layer).loops.length);
    });
    expect(most).toBeGreaterThanOrEqual(2);
    expect(outlineOf(layer).loops).toHaveLength(1);
  });

  it("stays finite and closed during a long random walk", async () => {
    const parts = scene();
    const { host, layer } = parts;
    const random = seeded(20261225);
    let read = 0;
    for (let step = 0; step < 240; step += 1) {
      move(host, random() * 400, random() * 300);
      await frame();
      const value = written(layer);
      if (value === "") continue;
      read += 1;
      expect(value).not.toMatch(/NaN|Infinity/);
      const data = value.slice(value.indexOf('"') + 1, value.lastIndexOf('"'));
      expect(data).toMatch(/^(M[^MZ]+Z)+$/);
      for (const loop of outlineOf(layer).loops) {
        const points = loop.match(/-?\d+(\.\d+)?/g) ?? [];
        expect(points.slice(-2)).toEqual(points.slice(0, 2));
      }
    }
    expect(read).toBeGreaterThanOrEqual(200);
  });

  it("asks for no frame at rest", async () => {
    const parts = scene();
    const { host, frames } = parts;
    expect(frames).not.toHaveBeenCalled();
    move(host, 150, 130);
    await settle(parts);
    expect(frames).toHaveBeenCalled();
    const asked = frames.mock.calls.length;
    for (let count = 0; count < 10; count += 1) await frame();
    expect(frames.mock.calls.length).toBe(asked);
  });

  it("closes on leave without ever showing the layer in full, and removes the variable", async () => {
    const parts = scene();
    const { host, layer } = parts;
    move(host, 150, 130);
    await settle(parts);
    leave(host);
    const seen: string[] = [];
    await settle(parts, () => seen.push(clip(layer)));
    expect(seen).not.toContain("none");
    expect(written(layer)).toBe("");
    expect(clip(layer)).toMatch(/^circle\(0/);
    expect(hit(host, 150, 130)).toBe(host);
  });

  it("starts from where the pointer comes back in, with no trail from the old place", async () => {
    const parts = scene();
    const { host, layer } = parts;
    host.style.setProperty("--sui-liquid-reveal-size", "40px");
    move(host, 60, 150);
    await settle(parts);
    leave(host);
    await settle(parts);
    move(host, 340, 150);
    let left = Number.POSITIVE_INFINITY;
    await settle(parts, () => {
      if (written(layer) !== "") left = Math.min(left, outlineOf(layer).left);
    });
    expect(left).toBeGreaterThanOrEqual(299);
    expectDisc(layer, 340, 150, 40);
  });

  it("is tuned by the size variable", async () => {
    const parts = scene();
    const { host, layer } = parts;
    host.style.setProperty("--sui-liquid-reveal-size", "40px");
    move(host, 200, 100);
    await settle(parts);
    expectDisc(layer, 200, 100, 40);
    expect(hit(host, 235, 100)).toBe(layer);
    expect(hit(host, 245, 100)).toBe(host);
  });

  it.each(["0ms", "-1s"])("follows at once with a lag of %s, and comes to rest", async (lag) => {
    const parts = scene();
    const { host, layer, frames } = parts;
    host.style.setProperty("--sui-liquid-reveal-size", "40px");
    host.style.setProperty("--sui-liquid-reveal-lag", lag);
    move(host, 60, 150);
    await frame();
    expectDisc(layer, 60, 150, 40);
    move(host, 340, 150);
    await frame();
    expectDisc(layer, 340, 150, 40);
    await frame();
    const asked = frames.mock.calls.length;
    for (let count = 0; count < 5; count += 1) await frame();
    expect(frames.mock.calls.length).toBe(asked);
  });

  it("follows late with a long lag", async () => {
    const parts = scene();
    const { host, layer } = parts;
    host.style.setProperty("--sui-liquid-reveal-size", "40px");
    move(host, 60, 150);
    await settle(parts);
    host.style.setProperty("--sui-liquid-reveal-lag", "60s");
    move(host, 340, 150);
    for (let count = 0; count < 5; count += 1) await frame();
    expect(outlineOf(layer).left).toBeLessThan(60);
  });

  it("shows nothing with a size of 0px, and comes to rest", async () => {
    const parts = scene();
    const { host, layer } = parts;
    host.style.setProperty("--sui-liquid-reveal-size", "0px");
    move(host, 150, 130);
    await settle(parts);
    move(host, 300, 130);
    await settle(parts);
    expect(clip(layer)).not.toBe("none");
    expect(hit(host, 300, 130)).toBe(host);
  });

  it("stays under the pointer with a border, a padding and a scrolled host", async () => {
    const parts = scene();
    const { host, layer } = parts;
    host.style.border = "12px solid black";
    host.style.padding = "20px";
    host.append(Object.assign(document.createElement("div"), { style: "height: 600px" }));
    host.scrollTop = 30;
    expect(host.scrollTop).toBe(30);
    host.style.setProperty("--sui-liquid-reveal-size", "40px");
    const around = host.getBoundingClientRect();
    const [x, y] = [around.left + 150, around.top + 130];
    pointer(host, x, y);
    await settle(parts);
    const box = layer.getBoundingClientRect();
    expectDisc(layer, x - box.left, y - box.top, 40);
    expect(document.elementFromPoint(x, y)).toBe(layer);
    expect(document.elementFromPoint(x, y - 45)).not.toBe(layer);
    expect(document.elementFromPoint(x, y + 45)).not.toBe(layer);
  });

  it("opens the layer in full from its focused button", () => {
    const { host, layer, above } = scene();
    focusByKeyboard(above);
    expect(clip(layer)).toBe("none");
    expect(hit(host, 399, 1)).toBe(layer);
  });

  it("opens when a focusable host takes the keyboard focus", () => {
    const { host, layer } = scene();
    host.tabIndex = 0;
    focusByKeyboard(host);
    expect(clip(layer)).toBe("none");
    expect(hit(host, 399, 1)).toBe(layer);
    expect(hit(host, 1, 299)).toBe(layer);
  });

  it("stays closed when the focus is on the content below, which is hit", async () => {
    const parts = scene();
    const { host, layer, below } = parts;
    move(host, 50, 45);
    await settle(parts);
    focusByKeyboard(below);
    await settle(parts);
    expect(host.getAttribute("data-spotlight")).toBe("focus");
    expect(clip(layer)).toMatch(/^circle\(0/);
    expect(hit(host, 50, 45)).toBe(below);
  });

  it("does not clip under data-motion, and a nested full turns the clip back on", async () => {
    const parts = scene();
    const { wrapper, host, layer } = parts;
    wrapper.setAttribute("data-motion", "reduced");
    move(host, 200, 100);
    await settle(parts);
    expect(clip(layer)).toBe("none");
    expect(hit(host, 390, 290)).toBe(layer);
    host.setAttribute("data-motion", "full");
    move(host, 200, 100);
    await settle(parts);
    expect(clip(layer)).toMatch(/^path\(/);
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const parts = scene();
    const { host, layer } = parts;
    move(host, 200, 100);
    await settle(parts);
    expect(clip(layer)).toBe("none");
    host.setAttribute("data-motion", "full");
    move(host, 200, 100);
    await settle(parts);
    expect(clip(layer)).toMatch(/^path\(/);
  });

  it("does not clip in print", async () => {
    const parts = scene();
    move(parts.host, 200, 100);
    await settle(parts);
    await commands.emulatePrint("print");
    expect(clip(parts.layer)).toBe("none");
  });

  it("holds a rule that lifts the clip without a hovering pointer", () => {
    const rules = Array.from(document.styleSheets)
      .flatMap((sheet) => mediaRules(sheet.cssRules))
      .filter((rule) => rule.cssText.includes("data-liquid-reveal"));
    expect(rules).toHaveLength(1);
    expect(rules[0]?.conditionText).toBe("(hover: none)");
    const style = rules[0]?.cssRules[0] as CSSStyleRule;
    expect(style.style.clipPath).toBe("none");
  });

  it("drops the pending frame, the variable and the listeners once cleaned up", async () => {
    const parts = scene();
    const { host, layer, frames, dispose } = parts;
    const cancel = vi.spyOn(window, "cancelAnimationFrame");
    move(host, 150, 130);
    await frame();
    await frame();
    expect(written(layer)).not.toBe("");
    const pending = frames.mock.results.at(-1)?.value as number;
    const asked = frames.mock.calls.length;
    dispose();
    expect(cancel).toHaveBeenCalledWith(pending);
    expect(written(layer)).toBe("");
    expect(host.hasAttribute("data-spotlight")).toBe(false);
    expect(clip(layer)).toBe("none");
    expect(hit(host, 390, 290)).toBe(layer);
    move(host, 300, 130);
    leave(host);
    host.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    await frame();
    await frame();
    expect(frames.mock.calls.length).toBe(asked);
    expect(written(layer)).toBe("");
    expect(host.hasAttribute("data-spotlight")).toBe(false);
  });

  it("returns nothing without an element or without a layer", () => {
    const bare = document.createElement("div");
    bare.append(document.createElement("div"));
    document.body.append(bare);
    expect(liquidReveal(null)).toBeUndefined();
    expect(liquidReveal(bare)).toBeUndefined();
    expect(bare.hasAttribute("data-spotlight")).toBe(false);
  });

  it("loses to an unlayered app rule", () => {
    const { layer } = scene();
    css("[data-liquid-reveal] { clip-path: none; }");
    expect(clip(layer)).toBe("none");
  });
});
