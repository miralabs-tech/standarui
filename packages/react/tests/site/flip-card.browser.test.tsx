import { act, type ReactNode, useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import "../../../core/src/site/flip-card.css";
import type { InputSystem } from "../../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../../src/nav";
import { FlipCard, type FlipCardProps } from "../../src/site/flip-card";
import { expectNoAxeViolations, fire, mount, realKey, settle, unmountAll } from "../render-harness";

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
  await commands.emulateReducedMotion(null);
  await commands.emulatePrint(null);
});

const card = (props: Partial<FlipCardProps> = {}) => (
  <FlipCard
    flipLabel="Details"
    front={
      <div style={{ height: 80 }}>
        <a href="#front" tabIndex={0}>
          Lamp
        </a>
      </div>
    }
    back={
      <div style={{ height: 140 }}>
        <a href="#back" tabIndex={0}>
          Buy
        </a>
      </div>
    }
    {...props}
  />
);

interface Scene {
  readonly root: HTMLElement;
  readonly faces: HTMLElement;
  readonly front: HTMLElement;
  readonly back: HTMLElement;
  readonly button: HTMLButtonElement;
}

function parts(container: HTMLElement): Scene {
  const find = <E extends HTMLElement>(selector: string): E =>
    container.querySelector(selector) as E;
  return {
    root: find("[data-flip-card]"),
    faces: find("[data-flip-card-faces]"),
    front: find("[data-flip-card-front]"),
    back: find("[data-flip-card-back]"),
    button: find<HTMLButtonElement>("[data-flip-card-trigger]"),
  };
}

function scene(node: ReactNode = card()): Scene {
  const handle = mount(<div style={{ width: 300 }}>{node}</div>);
  return parts(handle.container);
}

const turnOf = ({ faces }: Scene): number =>
  Number(getComputedStyle(faces).getPropertyValue("--sui-flip-card-turn"));

const opacities = ({ front, back }: Scene): [number, number] => [
  Number(getComputedStyle(front).opacity),
  Number(getComputedStyle(back).opacity),
];

function hold(at: Scene): Animation {
  const run = at.faces.getAnimations()[0] as Animation;
  run.pause();
  return run;
}

function finish({ faces }: Scene): void {
  for (const run of faces.getAnimations()) run.finish();
}

function hit({ faces }: Scene): Element | null {
  const box = faces.getBoundingClientRect();
  return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
}

describe("flip card", () => {
  it("is axe clean on both faces", async () => {
    const handle = mount(card());
    const at = parts(handle.container);
    await expectNoAxeViolations(handle.container);
    fire(() => at.button.click());
    finish(at);
    await expectNoAxeViolations(handle.container);
  });

  it("keeps the face that does not show out of reach of a screen reader", async () => {
    const handle = mount(card());
    handle.container.id = "flip-card";
    const at = parts(handle.container);
    const hidden = (): (Element | null)[] =>
      [...handle.container.querySelectorAll("a")].map((link) => link.closest("[inert]"));
    const snapshot = await commands.ariaSnapshot("#flip-card");
    expect(snapshot).toContain('button "Details"');
    expect(snapshot).toContain('link "Lamp"');
    expect(hidden()).toEqual([null, at.back]);
    fire(() => at.button.click());
    expect(hidden()).toEqual([at.front, null]);
  });

  it("gives the focus to the controls of the face that shows only", async () => {
    const at = scene();
    const [lamp, buy] = [at.front, at.back].map((face) => face.querySelector("a") as HTMLElement);
    fire(() => (lamp as HTMLElement).focus());
    await realKey("{Tab}");
    expect(document.activeElement).toBe(at.button);
    fire(() => at.button.click());
    fire(() => (buy as HTMLElement).focus());
    expect(document.activeElement).toBe(buy);
    await realKey("{Tab}");
    expect(document.activeElement).toBe(at.button);
    fire(() => (lamp as HTMLElement).focus());
    expect(document.activeElement).toBe(at.button);
  });

  it("is turned and turned back by its button, which keeps the focus", () => {
    const onFlippedChange = vi.fn();
    const onPressedChange = vi.fn();
    const at = scene(card({ onFlippedChange, parts: { trigger: { onPressedChange } } }));
    expect(at.button.getAttribute("aria-pressed")).toBe("false");
    expect(at.root.getAttribute("data-flip-card")).toBe("front");
    expect([at.front.inert, at.back.inert]).toEqual([false, true]);

    fire(() => at.button.focus());
    fire(() => at.button.click());
    expect(at.button.getAttribute("aria-pressed")).toBe("true");
    expect(at.root.getAttribute("data-flip-card")).toBe("back");
    expect([at.front.inert, at.back.inert]).toEqual([true, false]);
    expect(document.activeElement).toBe(at.button);

    fire(() => at.button.click());
    expect(at.button.getAttribute("aria-pressed")).toBe("false");
    expect(at.root.getAttribute("data-flip-card")).toBe("front");
    expect(document.activeElement).toBe(at.button);
    expect(onFlippedChange.mock.calls).toEqual([[{ flipped: true }], [{ flipped: false }]]);
    expect(onPressedChange.mock.calls).toEqual([[{ pressed: true }], [{ pressed: false }]]);
  });

  it("starts on its back with defaultFlipped", () => {
    const at = scene(card({ defaultFlipped: true }));
    expect(at.button.getAttribute("aria-pressed")).toBe("true");
    expect(at.faces.getAnimations()).toHaveLength(0);
    expect(opacities(at)).toEqual([0, 1]);
    fire(() => at.button.click());
    expect(at.root.getAttribute("data-flip-card")).toBe("front");
  });

  it("leaves a controlled value to the app", () => {
    const onFlippedChange = vi.fn();
    const handle = mount(card({ flipped: true, onFlippedChange }));
    const at = parts(handle.container);
    fire(() => at.button.click());
    expect(onFlippedChange.mock.calls).toEqual([[{ flipped: false }]]);
    expect(at.root.getAttribute("data-flip-card")).toBe("back");
    act(() => handle.render(card({ flipped: false, onFlippedChange })));
    expect(at.button.getAttribute("aria-pressed")).toBe("false");
    expect(at.root.getAttribute("data-flip-card")).toBe("front");
  });

  it("spreads the props of its parts, and keeps its own content", () => {
    const at = scene(
      card({
        parts: {
          front: { className: "front", children: "Other" },
          back: { render: <section /> },
          trigger: { children: "i" },
        },
      }),
    );
    expect(at.front.className).toBe("front");
    expect(at.front.textContent).toBe("Lamp");
    expect(at.back.tagName).toBe("SECTION");
    expect(at.button.textContent).toBe("i");
    expect(at.button.getAttribute("aria-label")).toBe("Details");
  });

  it("turns through a quarter turn, one face at a time", () => {
    const at = scene();
    expect(turnOf(at)).toBe(0);
    expect(opacities(at)).toEqual([1, 0]);
    fire(() => at.button.click());
    const run = hold(at);

    run.currentTime = 240;
    expect(turnOf(at)).toBeGreaterThan(0);
    expect(turnOf(at)).toBeLessThan(0.5);
    expect(opacities(at)).toEqual([1, 0]);

    run.currentTime = 360;
    expect(turnOf(at)).toBeGreaterThan(0.5);
    expect(turnOf(at)).toBeLessThan(1);
    expect(opacities(at)).toEqual([0, 1]);

    for (let time = 0; time <= 600; time += 25) {
      if (time === 300) continue;
      run.currentTime = time;
      expect(opacities(at)).toEqual(time < 300 ? [1, 0] : [0, 1]);
    }

    run.finish();
    expect(turnOf(at)).toBe(1);
    expect(opacities(at)).toEqual([0, 1]);
  });

  it("gives a click at its centre to the face that shows", () => {
    const at = scene();
    expect(at.front.contains(hit(at))).toBe(true);
    fire(() => at.button.click());
    finish(at);
    expect(at.back.contains(hit(at))).toBe(true);
  });

  it("is as tall as its taller face, whichever shows", () => {
    const at = scene();
    const heights = (): number[] => [at.faces, at.front, at.back].map((node) => node.offsetHeight);
    expect(heights()).toEqual([140, 140, 140]);
    fire(() => at.button.click());
    finish(at);
    expect(heights()).toEqual([140, 140, 140]);
  });

  it.each(["data-motion", "system"] as const)("cross-fades without turning by %s", async (by) => {
    if (by === "system") await commands.emulateReducedMotion("reduce");
    const at = scene(by === "data-motion" ? <div data-motion="reduced">{card()}</div> : card());
    const rotations = (): string[] =>
      [at.front, at.back].map((face) => getComputedStyle(face).rotate);
    expect(rotations()).toEqual(["none", "none"]);
    expect(opacities(at)).toEqual([1, 0]);
    fire(() => at.button.click());
    const run = hold(at);
    run.currentTime = 300;
    expect(rotations()).toEqual(["none", "none"]);
    for (const opacity of opacities(at)) expect(opacity).toBeCloseTo(0.5, 2);
    run.finish();
    expect(opacities(at)).toEqual([0, 1]);
  });

  it("turns again under a nested data-motion full", async () => {
    await commands.emulateReducedMotion("reduce");
    const at = scene(<div data-motion="full">{card()}</div>);
    expect(opacities(at)).toEqual([1, 0]);
    fire(() => at.button.click());
    hold(at).currentTime = 240;
    expect(getComputedStyle(at.front).rotate).not.toBe("none");
    expect(opacities(at)).toEqual([1, 0]);
  });

  it.each([false, true])("shows the current face flat in print, flipped %s", async (flipped) => {
    await commands.emulatePrint("print");
    const at = scene(card({ defaultFlipped: flipped }));
    expect([at.front, at.back].map((face) => getComputedStyle(face).rotate)).toEqual([
      "none",
      "none",
    ]);
    expect(opacities(at)).toEqual(flipped ? [0, 1] : [1, 0]);
  });

  it("is tuned by the duration and perspective variables", () => {
    const at = scene();
    at.root.style.setProperty("--sui-flip-card-duration", "2s");
    at.root.style.setProperty("--sui-flip-card-perspective", "500px");
    expect(getComputedStyle(at.faces).perspective).toBe("500px");
    fire(() => at.button.click());
    expect(hold(at).effect?.getComputedTiming().duration).toBe(2000);
  });

  it("loses to an unlayered app rule", () => {
    const style = document.createElement("style");
    style.dataset.test = "";
    style.textContent = "[data-flip-card-faces] { transition: none; }";
    document.head.append(style);
    const at = scene();
    expect(opacities(at)).toEqual([1, 0]);
    fire(() => at.button.click());
    expect(at.faces.getAnimations()).toHaveLength(0);
    expect(opacities(at)).toEqual([0, 1]);
  });

  it("is turned by a gamepad select on its button", async () => {
    let input: InputSystem | null = null;
    function Capture(): ReactNode {
      const system = useInputSystem();
      useEffect(() => {
        input = system;
      }, [system]);
      return null;
    }
    const at = scene(
      <NavProvider plugins={[spatialPlugin({ mode: "app" })]}>
        <Capture />
        {card()}
      </NavProvider>,
    );
    await settle();
    fire(() => at.button.focus());
    fire(() => (input as InputSystem | null)?.emit({ intent: "select", source: "gamepad" }));
    await settle();
    expect(at.button.getAttribute("aria-pressed")).toBe("true");
    expect(at.root.getAttribute("data-flip-card")).toBe("back");
  });
});
