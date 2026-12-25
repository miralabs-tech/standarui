import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import { circleReveal } from "../../src/site/circle-reveal";
import "../../src/site/circle-reveal.css";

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

function button(text: string, left: number, top: number): HTMLButtonElement {
  const node = document.createElement("button");
  node.textContent = text;
  node.style.cssText = `display: block; width: 80px; height: 30px; margin: ${top}px 0 0 ${left}px`;
  return node;
}

function scene({ install = true } = {}): {
  wrapper: HTMLElement;
  host: HTMLElement;
  layer: HTMLElement;
  below: HTMLButtonElement;
  above: HTMLButtonElement;
  dispose: VoidFunction;
} {
  const wrapper = document.createElement("div");
  const host = document.createElement("div");
  host.style.cssText = "width: 400px; height: 200px; overflow: hidden";
  const below = button("Below", 10, 10);
  const layer = document.createElement("div");
  layer.setAttribute("data-circle-reveal", "");
  layer.style.background = "white";
  const above = button("Above", 20, 140);
  layer.append(above);
  host.append("Content", below, layer);
  wrapper.append(host);
  document.body.append(wrapper);
  const dispose = install ? (circleReveal(host) as VoidFunction) : () => {};
  cleanups.push(dispose);
  return { wrapper, host, layer, below, above, dispose };
}

const radius = (layer: HTMLElement): string =>
  getComputedStyle(layer).getPropertyValue("--sui-circle-reveal-radius");

const clip = (layer: HTMLElement): string => getComputedStyle(layer).clipPath;

function finish(layer: HTMLElement): void {
  for (const animation of layer.getAnimations()) animation.finish();
}

function hit(host: HTMLElement, x: number, y: number): Element | null {
  const box = host.getBoundingClientRect();
  return document.elementFromPoint(box.left + x, box.top + y);
}

function move(host: HTMLElement, x: number, y: number): void {
  const box = host.getBoundingClientRect();
  host.dispatchEvent(
    new PointerEvent("pointermove", {
      bubbles: true,
      clientX: box.left + x,
      clientY: box.top + y,
    }),
  );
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

describe("circle-reveal", () => {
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
    expect(hit(host, 390, 190)).toBe(layer);
    expect(hit(host, 50, 45)).toBe(layer);
  });

  it("is closed once installed and idle, and the content below is hit", () => {
    const { host, layer, below } = scene();
    expect(host.getAttribute("data-spotlight")).toBe("idle");
    expect(radius(layer)).toBe("0px");
    expect(hit(host, 50, 45)).toBe(below);
    expect(hit(host, 390, 190)).toBe(host);
  });

  it("opens a circle at the pointer, moves it at once and closes it where it was", () => {
    const { host, layer } = scene();
    expect(radius(layer)).toBe("0px");

    move(host, 150, 100);
    finish(layer);
    expect(radius(layer)).toBe("120px");
    expect(clip(layer)).toBe("circle(120px at 150px 100px)");
    expect(hit(host, 260, 100)).toBe(layer);
    expect(hit(host, 280, 100)).toBe(host);

    move(host, 250, 100);
    expect(clip(layer)).toBe("circle(120px at 250px 100px)");
    expect(layer.getAnimations()).toHaveLength(0);
    expect(hit(host, 360, 100)).toBe(layer);

    host.dispatchEvent(new PointerEvent("pointerleave"));
    finish(layer);
    expect(clip(layer)).toBe("circle(0px at 250px 100px)");
    expect(hit(host, 250, 100)).toBe(host);
  });

  it("opens the layer in full from its focused button", () => {
    const { host, layer, above } = scene();
    expect(radius(layer)).toBe("0px");
    focusByKeyboard(above);
    finish(layer);
    expect(radius(layer)).toBe("150%");
    const [outer, box] = [host.getBoundingClientRect(), above.getBoundingClientRect()];
    const x = box.left + box.width / 2 - outer.left;
    const y = box.top + box.height / 2 - outer.top;
    expect(clip(layer)).toBe(`circle(150% at ${x}px ${y}px)`);
    expect(hit(host, 399, 1)).toBe(layer);
  });

  it("stays closed when the focus is on the content below, which is hit", () => {
    const { host, layer, below } = scene();
    expect(radius(layer)).toBe("0px");
    focusByKeyboard(below);
    finish(layer);
    expect(host.getAttribute("data-spotlight")).toBe("focus");
    expect(radius(layer)).toBe("0px");
    expect(hit(host, 50, 45)).toBe(below);
  });

  it("opens when a focusable host takes the keyboard focus", () => {
    const { host, layer } = scene();
    host.tabIndex = 0;
    expect(radius(layer)).toBe("0px");
    focusByKeyboard(host);
    finish(layer);
    expect(radius(layer)).toBe("150%");
    expect(hit(host, 399, 1)).toBe(layer);
    expect(hit(host, 1, 199)).toBe(layer);
  });

  it("is tuned by the size and duration variables", () => {
    const { host, layer } = scene();
    host.style.setProperty("--sui-circle-reveal-size", "40px");
    host.style.setProperty("--sui-circle-reveal-duration", "2s");
    expect(radius(layer)).toBe("0px");
    move(host, 200, 100);
    const [animation] = layer.getAnimations();
    expect(animation?.effect?.getTiming().duration).toBe(2000);
    finish(layer);
    expect(radius(layer)).toBe("40px");
    expect(hit(host, 235, 100)).toBe(layer);
    expect(hit(host, 245, 100)).toBe(host);
  });

  it("does not clip under data-motion, and a nested full turns the clip back on", () => {
    const { wrapper, host, layer } = scene();
    wrapper.setAttribute("data-motion", "reduced");
    move(host, 200, 100);
    expect(clip(layer)).toBe("none");
    expect(hit(host, 390, 190)).toBe(layer);
    host.setAttribute("data-motion", "full");
    expect(clip(layer)).toMatch(/^circle\(/);
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const { host, layer } = scene();
    move(host, 200, 100);
    expect(clip(layer)).toBe("none");
    host.setAttribute("data-motion", "full");
    expect(clip(layer)).toMatch(/^circle\(/);
  });

  it("does not clip in print", async () => {
    const { layer } = scene();
    await commands.emulatePrint("print");
    expect(clip(layer)).toBe("none");
  });

  it("holds a rule that lifts the clip without a hovering pointer", () => {
    const rules = Array.from(document.styleSheets)
      .flatMap((sheet) => mediaRules(sheet.cssRules))
      .filter((rule) => rule.cssText.includes("data-circle-reveal"));
    expect(rules).toHaveLength(1);
    expect(rules[0]?.conditionText).toBe("(hover: none)");
    const style = rules[0]?.cssRules[0] as CSSStyleRule;
    expect(style.style.clipPath).toBe("none");
  });

  it("gives the layer back in full once cleaned up", () => {
    const { host, layer, dispose } = scene();
    expect(radius(layer)).toBe("0px");
    dispose();
    expect(host.hasAttribute("data-spotlight")).toBe(false);
    expect(clip(layer)).toBe("none");
    expect(hit(host, 390, 190)).toBe(layer);
  });

  it("loses to an unlayered app rule", () => {
    const { layer } = scene();
    css("[data-circle-reveal] { clip-path: none; }");
    expect(clip(layer)).toBe("none");
  });
});
