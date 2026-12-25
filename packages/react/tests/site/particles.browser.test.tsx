import { act, type ReactNode, useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import "../../../core/src/site/particles.css";
import type { InputSystem } from "../../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../../src/nav";
import { Particles, type ParticlesProps } from "../../src/site/particles";
import { expectNoAxeViolations, fire, mount, settle, unmountAll } from "../render-harness";

declare module "vitest/browser" {
  interface BrowserCommands {
    ariaSnapshot: (selector: string) => Promise<string>;
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
    emulatePrint: (media: "print" | null) => Promise<void>;
  }
}

afterEach(async () => {
  unmountAll();
  document.body.replaceChildren();
  for (const node of document.head.querySelectorAll("style[data-test]")) node.remove();
  vi.restoreAllMocks();
  window.scrollTo(0, 0);
  await commands.emulateReducedMotion(null);
  await commands.emulatePrint(null);
});

const TEXT = "Lamps for every room";
const WAIT = { timeout: 10_000 };

const panel = (props: Partial<ParticlesProps> = {}) => (
  <Particles pauseLabel="Pause" {...props}>
    <div style={{ height: 200 }}>
      <a href="#lamps">{TEXT}</a>
    </div>
  </Particles>
);

interface Scene {
  readonly wrapper: HTMLElement;
  readonly root: HTMLElement;
  readonly button: HTMLButtonElement;
  readonly canvas: HTMLCanvasElement;
}

function parts(container: HTMLElement): Scene {
  const root = container.querySelector("[data-particles]") as HTMLElement;
  return {
    wrapper: root.parentElement as HTMLElement,
    root,
    button: root.querySelector("[data-particles-trigger]") as HTMLButtonElement,
    canvas: root.querySelector("[data-particles-canvas]") as HTMLCanvasElement,
  };
}

const wrapped = (node: ReactNode): ReactNode => (
  <div style={{ width: 300, color: "rgb(255, 0, 0)" }}>{node}</div>
);

const pixels = (canvas: HTMLCanvasElement): Uint8ClampedArray =>
  (canvas.getContext("2d") as CanvasRenderingContext2D).getImageData(
    0,
    0,
    canvas.width,
    canvas.height,
  ).data;

const differs = (first: Uint8ClampedArray, second: Uint8ClampedArray): boolean =>
  first.length !== second.length || first.some((value, index) => value !== second[index]);

const ink = (canvas: HTMLCanvasElement): number =>
  pixels(canvas).filter((value, index) => index % 4 === 3 && value > 0).length;

function colours(canvas: HTMLCanvasElement): string[] {
  const data = pixels(canvas);
  const found = new Set<string>();
  for (let at = 0; at < data.length; at += 4) {
    const [red = 0, green = 0, blue = 0, alpha = 0] = data.subarray(at, at + 4);
    if (alpha > 100) found.add([red, green, blue].map((value) => Math.round(value / 255)).join());
  }
  return [...found];
}

async function frames(count = 10): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

const drawn = (canvas: HTMLCanvasElement): Promise<void> =>
  vi.waitFor(() => expect(ink(canvas)).toBeGreaterThan(0), WAIT);

async function expectMoving(canvas: HTMLCanvasElement): Promise<void> {
  await drawn(canvas);
  const before = pixels(canvas);
  await vi.waitFor(() => expect(differs(before, pixels(canvas))).toBe(true), WAIT);
}

async function expectStill(canvas: HTMLCanvasElement): Promise<void> {
  await drawn(canvas);
  await vi.waitFor(async () => {
    const before = pixels(canvas);
    await frames();
    expect(differs(before, pixels(canvas))).toBe(false);
  }, WAIT);
}

async function scene(node: ReactNode = panel()): Promise<Scene> {
  const handle = mount(wrapped(node));
  const at = parts(handle.container.querySelector("div") as HTMLElement);
  await drawn(at.canvas);
  return at;
}

const display = (node: HTMLElement): string => getComputedStyle(node).display;

describe("particles", { timeout: 60_000 }, () => {
  it("reads its button and its content once, and is axe clean", async () => {
    const handle = mount(panel());
    handle.container.id = "particles";
    const snapshot = await commands.ariaSnapshot("#particles");
    expect(snapshot).toContain('button "Pause"');
    expect(snapshot.split(TEXT)).toHaveLength(2);
    const { button, canvas } = parts(handle.container);
    expect(canvas.nextElementSibling).toBe(button);
    expect(canvas.getAttribute("aria-hidden")).toBe("true");
    await expectNoAxeViolations(handle.container);
  });

  it("draws its dots in the text colour", async () => {
    const { canvas } = await scene();
    expect(colours(canvas)).toEqual(["1,0,0"]);
  });

  it("moves its dots", async () => {
    const { canvas } = await scene();
    await expectMoving(canvas);
  });

  it("is paused and restarted by its button", async () => {
    const onPausedChange = vi.fn();
    const onPressedChange = vi.fn();
    const at = await scene(panel({ onPausedChange, parts: { trigger: { onPressedChange } } }));
    at.wrapper.style.setProperty("--sui-particles-speed", "200px");
    expect(at.button.getAttribute("aria-pressed")).toBe("false");
    expect(at.root.getAttribute("data-particles")).toBe("running");
    await expectMoving(at.canvas);

    fire(() => at.button.click());
    expect(at.button.getAttribute("aria-pressed")).toBe("true");
    expect(at.root.getAttribute("data-particles")).toBe("paused");
    const still = pixels(at.canvas);
    await frames(20);
    expect(differs(still, pixels(at.canvas))).toBe(false);

    fire(() => at.button.click());
    expect(at.button.getAttribute("aria-pressed")).toBe("false");
    expect(at.root.getAttribute("data-particles")).toBe("running");
    await expectMoving(at.canvas);
    expect(onPausedChange.mock.calls).toEqual([[{ paused: true }], [{ paused: false }]]);
    expect(onPressedChange.mock.calls).toEqual([[{ pressed: true }], [{ pressed: false }]]);
  });

  it("keeps its dots in place through a pause", async () => {
    const at = await scene();
    at.wrapper.style.setProperty("--sui-particles-speed", "0px");
    await expectStill(at.canvas);
    const before = pixels(at.canvas);
    for (let press = 0; press < 2; press += 1) {
      fire(() => at.button.click());
      at.canvas.getContext("2d")?.reset();
      expect(ink(at.canvas)).toBe(0);
      await drawn(at.canvas);
      expect(differs(before, pixels(at.canvas))).toBe(false);
    }
  });

  it("starts paused with defaultPaused", async () => {
    const at = await scene(panel({ defaultPaused: true }));
    expect(at.button.getAttribute("aria-pressed")).toBe("true");
    await expectStill(at.canvas);
    fire(() => at.button.click());
    await expectMoving(at.canvas);
  });

  it("leaves a controlled value to the app", async () => {
    const onPausedChange = vi.fn();
    const handle = mount(panel({ paused: true, onPausedChange }));
    const at = parts(handle.container);
    fire(() => at.button.click());
    expect(onPausedChange.mock.calls).toEqual([[{ paused: false }]]);
    expect(at.root.getAttribute("data-particles")).toBe("paused");
    await expectStill(at.canvas);
    act(() => handle.render(panel({ paused: false, onPausedChange })));
    expect(at.button.getAttribute("aria-pressed")).toBe("false");
    await expectMoving(at.canvas);
  });

  it("shows the icon of the button, which keeps its name", async () => {
    const { button } = await scene(panel({ parts: { trigger: { children: "II" } } }));
    expect(button.textContent).toBe("II");
    expect(button.getAttribute("aria-label")).toBe("Pause");
  });

  it("stands still, yet drawn, under data-motion, and a nested full turns it back on", async () => {
    const at = await scene(<div data-motion="reduced">{panel()}</div>);
    await expectStill(at.canvas);
    expect(display(at.button)).toBe("none");
    at.root.setAttribute("data-motion", "full");
    expect(display(at.button)).not.toBe("none");
    await expectMoving(at.canvas);
  });

  it("follows data-motion as it changes", async () => {
    const at = await scene();
    await expectMoving(at.canvas);
    at.wrapper.setAttribute("data-motion", "reduced");
    await expectStill(at.canvas);
    at.wrapper.removeAttribute("data-motion");
    await expectMoving(at.canvas);
  });

  it("stops its dots when an app rule removes every transition", async () => {
    const style = document.createElement("style");
    style.dataset.test = "";
    style.textContent =
      "* { transition: none !important; } [data-particles-trigger] { position: absolute; }";
    document.head.append(style);
    const at = await scene();
    await expectMoving(at.canvas);
    at.wrapper.setAttribute("data-motion", "reduced");
    await expectStill(at.canvas);
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const at = await scene();
    await expectStill(at.canvas);
    expect(display(at.button)).toBe("none");
    at.root.setAttribute("data-motion", "full");
    await expectMoving(at.canvas);
  });

  it("stands still in print, without its button", async () => {
    await commands.emulatePrint("print");
    const at = await scene();
    expect(display(at.button)).toBe("none");
    await expectStill(at.canvas);
  });

  it("keeps its still button hidden from an unlayered app rule", async () => {
    const style = document.createElement("style");
    style.dataset.test = "";
    style.textContent = "button { display: inline-flex; }";
    document.head.append(style);
    const at = await scene(<div data-motion="reduced">{panel()}</div>);
    expect(display(at.button)).toBe("none");
  });

  it("repaints in a new colour while paused", async () => {
    const at = await scene(panel({ defaultPaused: true }));
    await expectStill(at.canvas);
    at.wrapper.style.color = "rgb(0, 0, 255)";
    await vi.waitFor(() => expect(colours(at.canvas)).toEqual(["0,0,1"]), WAIT);
  });

  it("is tuned by the gap and size variables", async () => {
    const at = await scene(panel({ defaultPaused: true }));
    await expectStill(at.canvas);
    const usual = ink(at.canvas);
    at.wrapper.style.setProperty("--sui-particles-gap", "200px");
    await vi.waitFor(() => expect(ink(at.canvas)).toBeLessThan(usual / 2), WAIT);
    at.wrapper.style.removeProperty("--sui-particles-gap");
    await vi.waitFor(() => expect(ink(at.canvas)).toBeGreaterThan(usual / 2), WAIT);
    at.wrapper.style.setProperty("--sui-particles-size", "16px");
    await vi.waitFor(() => expect(ink(at.canvas)).toBeGreaterThan(usual * 3), WAIT);
  });

  it("is tuned by the speed variable", async () => {
    const at = await scene();
    at.wrapper.style.setProperty("--sui-particles-speed", "0px");
    await expectStill(at.canvas);
    at.wrapper.style.setProperty("--sui-particles-speed", "200px");
    await expectMoving(at.canvas);
  });

  it("holds a gap of 0px as its smallest gap", async () => {
    const at = await scene(panel({ defaultPaused: true }));
    const usual = ink(at.canvas);
    at.wrapper.style.setProperty("--sui-particles-gap", "0px");
    await vi.waitFor(() => expect(ink(at.canvas)).toBeGreaterThan(usual * 5), WAIT);
  });

  it("follows the size of its root and the pixel ratio", async () => {
    const at = await scene();
    at.wrapper.style.width = "500px";
    await vi.waitFor(
      () => expect(at.canvas.width).toBe(Math.round(500 * window.devicePixelRatio)),
      WAIT,
    );
    vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(3);
    await vi.waitFor(() => expect(at.canvas.width).toBe(1500), WAIT);
    await drawn(at.canvas);
  });

  it("draws only while it is on screen", async () => {
    const clear = vi.spyOn(CanvasRenderingContext2D.prototype, "clearRect");
    await scene(
      <>
        {panel()}
        <div style={{ height: 4000 }} />
      </>,
    );
    window.scrollTo(0, 3000);
    await vi.waitFor(async () => {
      clear.mockClear();
      await frames();
      expect(clear).not.toHaveBeenCalled();
    }, WAIT);
    window.scrollTo(0, 0);
    await vi.waitFor(() => expect(clear.mock.calls.length).toBeGreaterThan(5), WAIT);
  });

  it("stops everything once unmounted", async () => {
    const clear = vi.spyOn(CanvasRenderingContext2D.prototype, "clearRect");
    const resize = vi.spyOn(ResizeObserver.prototype, "disconnect");
    const intersection = vi.spyOn(IntersectionObserver.prototype, "disconnect");
    const handle = mount(wrapped(panel()));
    const { canvas } = parts(handle.container.querySelector("div") as HTMLElement);
    await expectMoving(canvas);
    handle.unmount();
    expect(resize).toHaveBeenCalled();
    expect(intersection).toHaveBeenCalled();
    clear.mockClear();
    canvas.dispatchEvent(new TransitionEvent("transitionend"));
    await frames();
    expect(clear).not.toHaveBeenCalled();
  });

  it("keeps its content above the dots, which take no pointer", async () => {
    const { root, canvas } = await scene();
    const link = root.querySelector("a") as HTMLElement;
    const box = link.getBoundingClientRect();
    const hit = (): Element | null =>
      document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    expect(getComputedStyle(canvas).pointerEvents).toBe("none");
    expect(hit()).toBe(link);
    canvas.style.pointerEvents = "auto";
    expect(hit()).toBe(link);
  });

  it("is paused by a gamepad select on its button", async () => {
    let input: InputSystem | null = null;
    function Capture(): ReactNode {
      const system = useInputSystem();
      useEffect(() => {
        input = system;
      }, [system]);
      return null;
    }
    const at = await scene(
      <NavProvider plugins={[spatialPlugin({ mode: "app" })]}>
        <Capture />
        {panel()}
      </NavProvider>,
    );
    await settle();
    fire(() => at.button.focus());
    fire(() => (input as InputSystem | null)?.emit({ intent: "select", source: "gamepad" }));
    await settle();
    expect(at.button.getAttribute("aria-pressed")).toBe("true");
    await expectStill(at.canvas);
  });
});
