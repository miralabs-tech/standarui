import { afterEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { clipReveal } from "../../src/effects/clip-reveal";
import { createMagnetic, magnetic } from "../../src/effects/magnetic";
import { morphView } from "../../src/effects/morph-view";
import { playShake, shake } from "../../src/effects/shake";
import { spotlight } from "../../src/effects/spotlight";
import { createStagger, stagger } from "../../src/effects/stagger";
import { tilt } from "../../src/effects/tilt";
import { trackDragAxis } from "../../src/interaction/drag-axis";
import type { Effect } from "../../src/types";

declare module "vitest/browser" {
  interface BrowserCommands {
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
  }
}

const cleanups: VoidFunction[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
  for (const node of document.head.querySelectorAll("style[data-test]")) node.remove();
  vi.restoreAllMocks();
  await commands.emulateReducedMotion(null);
});

function element(markup = "<div></div>"): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = markup;
  const node = host.firstElementChild as HTMLElement;
  document.body.append(node);
  node.style.cssText = "position: fixed; left: 100px; top: 100px; width: 100px; height: 40px";
  return node;
}

function use(effect: Effect, node: HTMLElement): VoidFunction {
  const cleanup = effect(node) ?? (() => {});
  cleanups.push(cleanup);
  return cleanup;
}

function css(text: string): void {
  const style = document.createElement("style");
  style.dataset.test = "";
  style.textContent = text;
  document.head.append(style);
}

function pointer(target: EventTarget, type: string, init: PointerEventInit = {}): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      buttons: 1,
      ...init,
    }),
  );
}

const value = (node: HTMLElement, name: string): string => node.style.getPropertyValue(name);

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const written = (node: HTMLElement): string[] => [
  ...node.getAttributeNames().filter((name) => name.startsWith("data-") && name !== "data-motion"),
  ...[...node.style].filter((name) => name.startsWith("--")),
];

const reduced: [string, (node: HTMLElement) => Promise<void>][] = [
  ["attribute", async (node) => node.setAttribute("data-motion", "reduced")],
  ["media query", async () => commands.emulateReducedMotion("reduce")],
];

describe("magnetic", () => {
  it("follows a mouse, measured from the box at rest and bounded", () => {
    const node = element();
    node.style.translate = "var(--sui-magnetic-x, 0px) var(--sui-magnetic-y, 0px)";
    use(magnetic, node);
    expect(node.dataset.magnetic).toBe("idle");

    pointer(node, "pointermove", { clientX: 160, clientY: 130 });
    expect(node.dataset.magnetic).toBe("active");
    expect(value(node, "--sui-magnetic-x")).toBe("3.00px");
    expect(value(node, "--sui-magnetic-y")).toBe("3.00px");
    pointer(node, "pointermove", { clientX: 160, clientY: 130 });
    expect(value(node, "--sui-magnetic-x")).toBe("3.00px");

    pointer(node, "pointermove", { clientX: 900, clientY: -900 });
    expect(value(node, "--sui-magnetic-x")).toBe("12.00px");
    expect(value(node, "--sui-magnetic-y")).toBe("-12.00px");

    pointer(node, "pointerleave");
    expect(node.dataset.magnetic).toBe("idle");
    expect(value(node, "--sui-magnetic-x")).toBe("0.00px");
  });

  it("takes its strength and leaves nothing behind", () => {
    const node = element();
    const cleanup = use(createMagnetic({ strength: 0.2 }), node);
    pointer(node, "pointermove", { clientX: 160, clientY: 120 });
    expect(value(node, "--sui-magnetic-x")).toBe("2.00px");
    cleanup();
    expect(written(node)).toEqual([]);
    pointer(node, "pointermove", { clientX: 160, clientY: 120 });
    expect(written(node)).toEqual([]);
  });

  it.each(["touch", "pen"])("ignores a %s pointer", (pointerType) => {
    const node = element();
    use(magnetic, node);
    pointer(node, "pointermove", { clientX: 160, clientY: 130, pointerType });
    expect(node.dataset.magnetic).toBe("idle");
  });

  it.each([
    "<button disabled></button>",
    '<div aria-disabled="true"></div>',
    "<div data-disabled></div>",
  ])("does nothing on %s", (markup) => {
    const node = element(markup);
    use(magnetic, node);
    pointer(node, "pointermove", { clientX: 160, clientY: 130 });
    expect(node.dataset.magnetic).toBe("idle");
    expect(value(node, "--sui-magnetic-x")).toBe("");
  });

  it.each(reduced)("moves nothing under reduced motion by %s", async (_how, reduce) => {
    const node = element();
    use(magnetic, node);
    await reduce(node);
    pointer(node, "pointermove", { clientX: 160, clientY: 130 });
    expect(value(node, "--sui-magnetic-x")).toBe("");
  });
});

describe("tilt", () => {
  const drag = async (node: HTMLElement): Promise<void> => {
    pointer(node, "pointerdown", { clientX: 110, clientY: 110 });
    for (let step = 1; step <= 6; step += 1) {
      await wait(16);
      pointer(document, "pointermove", { clientX: 110 + step * 40, clientY: 110 });
    }
  };
  const angle = (node: HTMLElement): number => Number.parseFloat(value(node, "--sui-tilt") || "0");

  it("leans with the velocity, bounded, and returns when the pointer rests", async () => {
    const node = element();
    use(tilt, node);
    await drag(node);
    expect(angle(node)).toBeGreaterThan(0);
    expect(angle(node)).toBeLessThanOrEqual(8);
    await vi.waitFor(() => expect(value(node, "--sui-tilt")).toBe("0deg"), { timeout: 3000 });
  });

  it("runs no frame when idle and none once back at rest", async () => {
    const node = element();
    const frames = vi.spyOn(window, "requestAnimationFrame");
    use(tilt, node);
    pointer(document, "pointermove", { clientX: 300 });
    expect(frames).not.toHaveBeenCalled();
    await drag(node);
    pointer(document, "pointerup");
    await vi.waitFor(() => expect(value(node, "--sui-tilt")).toBe("0deg"), { timeout: 3000 });
    frames.mockClear();
    await wait(80);
    expect(frames).not.toHaveBeenCalled();
  });

  it("shares the node with a drag axis", async () => {
    const node = element();
    const onDrag = vi.fn();
    const onDragEnd = vi.fn();
    cleanups.push(trackDragAxis(node, { axis: "inline", onDrag, onDragEnd }));
    use(tilt, node);
    await drag(node);
    pointer(document, "pointerup", { clientX: 350 });
    expect(onDrag).toHaveBeenCalled();
    expect(onDragEnd).toHaveBeenCalledOnce();
    expect(angle(node)).toBeGreaterThan(0);
  });

  it("removes its channel and listeners", async () => {
    const node = element();
    const cleanup = use(tilt, node);
    await drag(node);
    cleanup();
    expect(written(node)).toEqual([]);
    pointer(document, "pointermove", { clientX: 900 });
    await wait(40);
    expect(written(node)).toEqual([]);
  });

  it.each(reduced)("moves nothing under reduced motion by %s", async (_how, reduce) => {
    const node = element();
    use(tilt, node);
    await reduce(node);
    await drag(node);
    expect(value(node, "--sui-tilt")).toBe("");
  });
});

describe("spotlight", () => {
  it("follows the pointer, then the focused element's centre", () => {
    const node = element('<div><button style="width:20px;height:20px">a</button></div>');
    use(spotlight, node);
    expect(node.dataset.spotlight).toBe("idle");
    pointer(node, "pointermove", { clientX: 130, clientY: 110 });
    expect(node.dataset.spotlight).toBe("pointer");
    expect(value(node, "--sui-spotlight-x")).toBe("30.00px");
    expect(value(node, "--sui-spotlight-y")).toBe("10.00px");
    pointer(node, "pointerleave");
    expect(node.dataset.spotlight).toBe("idle");

    const button = node.querySelector("button") as HTMLButtonElement;
    button.focus({ focusVisible: true } as FocusOptions);
    const box = node.getBoundingClientRect();
    const target = button.getBoundingClientRect();
    expect(node.dataset.spotlight).toBe("focus");
    expect(value(node, "--sui-spotlight-x")).toBe(
      `${(target.left + target.width / 2 - box.left).toFixed(2)}px`,
    );
    button.blur();
    expect(node.dataset.spotlight).toBe("idle");
  });

  it("removes what it wrote", () => {
    const node = element();
    const cleanup = use(spotlight, node);
    pointer(node, "pointermove", { clientX: 130, clientY: 110 });
    cleanup();
    expect(written(node)).toEqual([]);
  });

  it.each(reduced)("moves nothing under reduced motion by %s", async (_how, reduce) => {
    const node = element();
    use(spotlight, node);
    await reduce(node);
    pointer(node, "pointermove", { clientX: 130, clientY: 110 });
    expect(node.dataset.spotlight).toBe("idle");
    expect(value(node, "--sui-spotlight-x")).toBe("");
  });
});

describe("shake", () => {
  const form = "<form><input><input></form>";
  const inputs = (node: HTMLElement): HTMLInputElement[] => [...node.querySelectorAll("input")];
  const animation = "@keyframes t { to { translate: 2px } } [data-shake] { animation: t 40ms }";

  it("runs once when a field turns invalid, and not on mount", async () => {
    css(animation);
    const node = element(form);
    const [first, second] = inputs(node);
    first?.setAttribute("aria-invalid", "true");
    use(shake, node);
    await wait(0);
    expect(node.hasAttribute("data-shake")).toBe(false);

    second?.setAttribute("data-invalid", "");
    await wait(0);
    expect(node.hasAttribute("data-shake")).toBe(true);
    await vi.waitFor(() => expect(node.hasAttribute("data-shake")).toBe(false), { timeout: 800 });
  });

  it("sees the node itself and a child added invalid", async () => {
    const node = element(form);
    use(shake, node);
    node.setAttribute("data-invalid", "");
    await wait(0);
    expect(node.hasAttribute("data-shake")).toBe(true);
    node.removeAttribute("data-shake");
    const added = document.createElement("input");
    added.setAttribute("aria-invalid", "true");
    node.append(added);
    await wait(0);
    expect(node.hasAttribute("data-shake")).toBe(true);
  });

  it("falls back when no animation ends, and by hand", async () => {
    const node = element();
    playShake(node);
    expect(node.hasAttribute("data-shake")).toBe(true);
    await vi.waitFor(() => expect(node.hasAttribute("data-shake")).toBe(false), { timeout: 2000 });
  });

  it("leaves nothing behind", async () => {
    const node = element();
    const cleanup = use(shake, node);
    playShake(node);
    cleanup();
    expect(written(node)).toEqual([]);
    node.setAttribute("data-invalid", "");
    await wait(0);
    expect(node.hasAttribute("data-shake")).toBe(false);
  });

  it.each(reduced)("moves nothing under reduced motion by %s", async (_how, reduce) => {
    const node = element();
    use(shake, node);
    await reduce(node);
    node.setAttribute("data-invalid", "");
    await wait(0);
    playShake(node);
    expect(node.hasAttribute("data-shake")).toBe(false);
  });
});

describe("stagger", () => {
  const list = "<ul><li>a</li><li>b</li><li>c</li></ul>";
  const animation =
    "@keyframes t { from { opacity: 0 } } [data-stagger] > li { animation: t 80ms both; animation-delay: calc(var(--sui-stagger-index) * 20ms) }";
  const indexes = (node: HTMLElement): string[] =>
    [...node.children].map((child) => value(child as HTMLElement, "--sui-stagger-index"));

  it("numbers the children up to the limit until the last entry has ended", async () => {
    css(animation);
    const node = element(list);
    use(createStagger({ limit: 1 }), node);
    expect(indexes(node)).toEqual(["0", "1", "1"]);
    expect(node.dataset.stagger).toBe("in");
    const late = document.createElement("li");
    node.append(late);
    expect(value(late, "--sui-stagger-index")).toBe("");
    await vi.waitFor(() => expect(node.dataset.stagger).toBeUndefined());
  });

  it("plays on the first mount only, and again if it was cut short", async () => {
    css(animation);
    const node = element(list);
    use(stagger, node)();
    expect(written(node)).toEqual([]);
    expect(indexes(node)).toEqual(["", "", ""]);
    use(stagger, node);
    expect(node.dataset.stagger).toBe("in");
    await vi.waitFor(() => expect(node.dataset.stagger).toBeUndefined());
    expect(stagger(node)).toBeUndefined();
  });

  it.each(reduced)("moves nothing under reduced motion by %s", async (_how, reduce) => {
    const node = element(list);
    await reduce(node);
    use(stagger, node);
    expect(written(node)).toEqual([]);
    expect(indexes(node)).toEqual(["", "", ""]);
  });
});

describe("clip-reveal", () => {
  const animation = "@keyframes t { from { opacity: 0 } } [data-reveal] { animation: t 60ms }";
  const origin = (node: HTMLElement): string[] =>
    ["x", "y", "radius"].map((name) => value(node, `--sui-reveal-${name}`));

  it("opens from a recent press, and ends with its animation", async () => {
    css(animation);
    pointer(document.body, "pointerdown", { clientX: 110, clientY: 110 });
    const node = element();
    use(clipReveal, node);
    expect(origin(node)).toEqual(["10.00px", "10.00px", "95px"]);
    expect(node.dataset.reveal).toBe("in");
    await vi.waitFor(() => expect(node.dataset.reveal).toBeUndefined());
    expect(clipReveal(node)).toBeUndefined();
  });

  it("opens from the focused element, else from the centre", () => {
    const later = performance.now() + 5000;
    vi.spyOn(performance, "now").mockReturnValue(later);
    const centred = element();
    use(clipReveal, centred);
    expect(origin(centred)).toEqual(["50.00px", "20.00px", "54px"]);

    const button = element("<button>a</button>");
    button.style.left = "300px";
    button.focus();
    const node = element();
    use(clipReveal, node);
    expect(origin(node)).toEqual(["250.00px", "20.00px", "251px"]);
  });

  it("removes what it wrote", () => {
    const node = element();
    use(clipReveal, node)();
    expect(written(node)).toEqual([]);
  });

  it.each(reduced)("moves nothing under reduced motion by %s", async (_how, reduce) => {
    const node = element();
    await reduce(node);
    use(clipReveal, node);
    expect(written(node)).toEqual([]);
  });
});

describe("morphView", () => {
  it("applies the update and settles when the transition is over", async () => {
    const node = element();
    await morphView(() => {
      node.textContent = "after";
    });
    expect(node.textContent).toBe("after");
  });

  it("skips a running transition for a second call, keeping both updates", async () => {
    const node = element();
    const first = morphView(() => node.append("a"));
    const second = morphView(() => node.append("b"));
    await Promise.all([first, second]);
    expect(node.textContent).toBe("ab");
  });

  it("hands the error of the update to the caller", async () => {
    await expect(
      morphView(() => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });

  it.each(reduced)("starts no transition under reduced motion by %s", async (_how, reduce) => {
    const node = element();
    await reduce(node);
    if (typeof document.startViewTransition !== "function") return;
    const start = vi.spyOn(document, "startViewTransition");
    const update = vi.fn();
    const done = morphView(update, { node });
    expect(update).toHaveBeenCalledOnce();
    expect(start).not.toHaveBeenCalled();
    await done;
  });
});
