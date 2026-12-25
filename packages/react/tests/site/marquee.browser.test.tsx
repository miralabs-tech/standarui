import { act, type ReactNode, useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import "../../../core/src/site/marquee.css";
import type { InputSystem } from "../../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../../src/nav";
import { Marquee, type MarqueeProps } from "../../src/site/marquee";
import { expectNoAxeViolations, fire, mount, realKey, settle, unmountAll } from "../render-harness";

declare module "vitest/browser" {
  interface BrowserCommands {
    ariaSnapshot: (selector: string) => Promise<string>;
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
    emulatePrint: (media: "print" | null) => Promise<void>;
  }
}

const moveMouseAway = (): Promise<void> =>
  commands.mouse([{ type: "move", x: window.innerWidth - 2, y: window.innerHeight - 2 }]);

afterEach(async () => {
  unmountAll();
  document.body.replaceChildren();
  for (const node of document.head.querySelectorAll("style[data-test]")) node.remove();
  await moveMouseAway();
  await commands.emulateReducedMotion(null);
  await commands.emulatePrint(null);
});

const NAMES = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot"];

const links = (names: readonly string[]): ReactNode =>
  names.map((name) => (
    <a key={name} href={`#${name}`} tabIndex={0} style={{ display: "inline-block", width: 120 }}>
      {name}
    </a>
  ));

const strip = (props: Partial<MarqueeProps> = {}, names: readonly string[] = NAMES) => (
  <Marquee pauseLabel="Pause" {...props}>
    {links(names)}
  </Marquee>
);

interface Scene {
  readonly root: HTMLElement;
  readonly button: HTMLButtonElement;
  readonly viewport: HTMLElement;
  readonly content: HTMLElement;
  readonly copy: HTMLElement;
}

function parts(container: HTMLElement): Scene {
  const root = container.querySelector("[data-marquee]") as HTMLElement;
  const viewport = root.querySelector("[data-marquee-viewport]") as HTMLElement;
  return {
    root,
    button: root.querySelector("[data-marquee-trigger]") as HTMLButtonElement,
    viewport,
    content: viewport.children[0] as HTMLElement,
    copy: viewport.children[1] as HTMLElement,
  };
}

function scene(node: ReactNode = strip(), dir: "ltr" | "rtl" = "ltr"): Scene {
  const handle = mount(
    <div dir={dir} style={{ width: 300 }}>
      {node}
    </div>,
  );
  return parts(handle.container);
}

const runOf = (node: HTMLElement): Animation => node.getAnimations()[0] as Animation;

const left = (node: HTMLElement): number => node.getBoundingClientRect().left;

const states = ({ content, copy }: Scene): string[] => [
  runOf(content).playState,
  runOf(copy).playState,
];

const RUNNING = ["running", "running"];
const PAUSED = ["paused", "paused"];

function expectStill({ button, viewport, content, copy }: Scene): void {
  expect(content.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(copy).display).toBe("none");
  expect(getComputedStyle(button).display).toBe("none");
  const window = viewport.getBoundingClientRect();
  for (const item of content.children) {
    const box = item.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(window.left - 0.5);
    expect(box.right).toBeLessThanOrEqual(window.right + 0.5);
  }
}

async function realPointer(
  x: number,
  y: number,
  types: readonly ("move" | "down" | "up")[],
): Promise<void> {
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    await commands.mouse([{ type: "move", x: x - 2, y }, ...types.map((type) => ({ type, x, y }))]);
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  }
  await settle();
}

function showCopy({ root, content, copy }: Scene): { x: number; y: number } {
  root.style.setProperty("--sui-marquee-duration", "1000s");
  for (const node of [content, copy]) runOf(node).currentTime = 900_000;
  const box = (copy.children[0] as HTMLElement).getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function swap(at: Scene): Promise<void> {
  const { x, y } = showCopy(at);
  await realPointer(x, y, ["move"]);
  await vi.waitFor(() => expect(at.viewport.getAttribute("data-marquee-viewport")).toBe("swapped"));
  await moveMouseAway();
}

describe("marquee", () => {
  it("reads its items once and is axe clean", async () => {
    const handle = mount(strip());
    handle.container.id = "marquee";
    const snapshot = await commands.ariaSnapshot("#marquee");
    expect(snapshot).toContain('button "Pause"');
    for (const name of NAMES) expect(snapshot.split(`link "${name}"`)).toHaveLength(2);
    const { button, viewport, copy } = parts(handle.container);
    expect(button.nextElementSibling).toBe(viewport);
    expect(copy.getAttribute("aria-hidden")).toBe("true");
    expect(copy.hasAttribute("inert")).toBe(true);
    await expectNoAxeViolations(handle.container);
  });

  it.each(["ltr", "rtl"] as const)("moves its two copies, joined, in %s", async (dir) => {
    const { content, copy } = scene(strip(), dir);
    const sign = dir === "ltr" ? -1 : 1;
    const before = left(content);
    await vi.waitFor(() => expect((left(content) - before) * sign).toBeGreaterThan(1));
    for (const share of [0, 0.5, 0.99]) {
      for (const node of [content, copy]) {
        runOf(node).pause();
        runOf(node).currentTime = 20_000 * share;
      }
      const first = content.getBoundingClientRect();
      const second = copy.getBoundingClientRect();
      expect(second.width).toBeCloseTo(first.width, 1);
      if (dir === "ltr") expect(second.left).toBeCloseTo(first.right, 1);
      else expect(second.right).toBeCloseTo(first.left, 1);
    }
  });

  it("follows the nearest dir, ltr inside rtl", async () => {
    const { content, copy } = scene(<div dir="ltr">{strip()}</div>, "rtl");
    const before = left(content);
    await vi.waitFor(() => expect(before - left(content)).toBeGreaterThan(1));
    expect(left(copy)).toBeCloseTo(content.getBoundingClientRect().right, 1);
  });

  it("fills the window with a content shorter than it", () => {
    const { viewport, content, copy } = scene(strip({}, ["Alpha"]));
    expect(content.getBoundingClientRect().width).toBeCloseTo(viewport.clientWidth, 1);
    expect(copy.getBoundingClientRect().width).toBeCloseTo(viewport.clientWidth, 1);
  });

  it("is paused and restarted by its button", () => {
    const onPausedChange = vi.fn();
    const onPressedChange = vi.fn();
    const at = scene(strip({ onPausedChange, parts: { trigger: { onPressedChange } } }));
    expect(at.button.getAttribute("aria-pressed")).toBe("false");
    expect(at.root.getAttribute("data-marquee")).toBe("running");
    expect(states(at)).toEqual(RUNNING);

    fire(() => at.button.click());
    expect(at.button.getAttribute("aria-pressed")).toBe("true");
    expect(at.root.getAttribute("data-marquee")).toBe("paused");
    expect(states(at)).toEqual(PAUSED);

    fire(() => at.button.click());
    expect(at.button.getAttribute("aria-pressed")).toBe("false");
    expect(states(at)).toEqual(RUNNING);
    expect(onPausedChange.mock.calls).toEqual([[{ paused: true }], [{ paused: false }]]);
    expect(onPressedChange.mock.calls).toEqual([[{ pressed: true }], [{ pressed: false }]]);
  });

  it("starts paused with defaultPaused", () => {
    const at = scene(strip({ defaultPaused: true }));
    expect(at.button.getAttribute("aria-pressed")).toBe("true");
    expect(states(at)).toEqual(PAUSED);
    fire(() => at.button.click());
    expect(states(at)).toEqual(RUNNING);
  });

  it("leaves a controlled value to the app", () => {
    const onPausedChange = vi.fn();
    const handle = mount(strip({ paused: true, onPausedChange }));
    const at = parts(handle.container);
    fire(() => at.button.click());
    expect(onPausedChange.mock.calls).toEqual([[{ paused: false }]]);
    expect(at.root.getAttribute("data-marquee")).toBe("paused");
    expect(states(at)).toEqual(PAUSED);
    act(() => handle.render(strip({ paused: false, onPausedChange })));
    expect(at.button.getAttribute("aria-pressed")).toBe("false");
    expect(states(at)).toEqual(RUNNING);
  });

  it("shows the icon of the button, which keeps its name", () => {
    const { button } = scene(strip({ parts: { trigger: { children: "II" } } }));
    expect(button.textContent).toBe("II");
    expect(button.getAttribute("aria-label")).toBe("Pause");
  });

  it("waits while hovered", async () => {
    const at = scene();
    await userEvent.hover(at.viewport);
    await vi.waitFor(() => expect(states(at)).toEqual(PAUSED));
    await moveMouseAway();
    await vi.waitFor(() => expect(states(at)).toEqual(RUNNING));
  });

  it("waits while it holds the focus", () => {
    const at = scene();
    const link = at.content.children[0] as HTMLElement;
    fire(() => link.focus());
    expect(states(at)).toEqual(PAUSED);
    fire(() => link.blur());
    expect(states(at)).toEqual(RUNNING);
  });

  it.each(["ltr", "rtl"] as const)(
    "brings a link that takes the keyboard focus inside the window, in %s",
    async (dir) => {
      const at = scene(strip(), dir);
      at.root.style.setProperty("--sui-marquee-duration", "1000s");
      fire(() => at.button.focus());
      for (const link of at.content.children) {
        await realKey("{Tab}");
        expect(document.activeElement).toBe(link);
        const window = at.viewport.getBoundingClientRect();
        const box = link.getBoundingClientRect();
        expect(box.left).toBeGreaterThanOrEqual(window.left - 1);
        expect(box.right).toBeLessThanOrEqual(window.right + 1);
        expect(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)).toBe(link);
        expect(runOf(at.copy).currentTime).toBe(runOf(at.content).currentTime);
      }
    },
  );

  it("does not jump when a link is clicked", async () => {
    const at = scene();
    at.root.style.setProperty("--sui-marquee-duration", "1000s");
    const link = at.content.children[1] as HTMLElement;
    await userEvent.hover(at.viewport);
    await vi.waitFor(() => expect(states(at)).toEqual(PAUSED));
    const time = runOf(at.content).currentTime;
    await userEvent.click(link);
    expect(runOf(at.content).currentTime).toBe(time);
    await moveMouseAway();
  });

  it.each(["ltr", "rtl"] as const)(
    "gives a click on the copy to the original item, in %s",
    async (dir) => {
      const clicked: EventTarget[] = [];
      const at = scene(
        <Marquee pauseLabel="Pause">
          {NAMES.map((name) => (
            <a
              key={name}
              href={`#${name}`}
              style={{ display: "inline-block", width: 120 }}
              onClick={(event) => {
                event.preventDefault();
                clicked.push(event.currentTarget);
              }}
            >
              {name}
            </a>
          ))}
        </Marquee>,
        dir,
      );
      const { x, y } = showCopy(at);
      await realPointer(x, y, ["move", "down", "up"]);
      expect(clicked).toEqual([at.content.children[0]]);
    },
  );

  it.each(["ltr", "rtl"] as const)(
    "still brings a focused link inside the window after a swap, in %s",
    async (dir) => {
      const at = scene(strip(), dir);
      await swap(at);
      fire(() => at.button.focus());
      for (const link of at.content.children) {
        await realKey("{Tab}");
        expect(document.activeElement).toBe(link);
        expect(at.viewport.getAttribute("data-marquee-viewport")).toBe("");
        const box = link.getBoundingClientRect();
        expect(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)).toBe(link);
      }
    },
  );

  it.each(["data-motion", "print"] as const)(
    "shows a swapped strip at its place when still by %s",
    async (by) => {
      const at = scene();
      await swap(at);
      if (by === "print") await commands.emulatePrint("print");
      else at.root.setAttribute("data-motion", "reduced");
      expect(at.viewport.getAttribute("data-marquee-viewport")).toBe("swapped");
      expect(getComputedStyle(at.content).transform).toBe("none");
      expectStill(at);
    },
  );

  it("stands still under data-motion, and a nested full turns it back on", () => {
    const at = scene(<div data-motion="reduced">{strip()}</div>);
    expectStill(at);
    at.root.setAttribute("data-motion", "full");
    expect(states(at)).toEqual(RUNNING);
    expect(getComputedStyle(at.button).display).not.toBe("none");
    expect(getComputedStyle(at.copy).display).toBe("flex");
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const at = scene();
    expectStill(at);
    at.root.setAttribute("data-motion", "full");
    expect(states(at)).toEqual(RUNNING);
  });

  it("stands still in print", async () => {
    await commands.emulatePrint("print");
    expectStill(scene());
  });

  it("keeps its still button hidden from an unlayered app rule", () => {
    const style = document.createElement("style");
    style.dataset.test = "";
    style.textContent = "button { display: inline-flex; }";
    document.head.append(style);
    const at = scene(<div data-motion="reduced">{strip()}</div>);
    expect(getComputedStyle(at.button).display).toBe("none");
  });

  it("is tuned by the duration and gap variables", () => {
    const at = scene();
    at.root.style.setProperty("--sui-marquee-duration", "5s");
    at.root.style.setProperty("--sui-marquee-gap", "50px");
    expect(runOf(at.content).effect?.getComputedTiming().duration).toBe(5000);
    const [first, second] = [...at.content.children].map((item) => item.getBoundingClientRect());
    expect((second?.left ?? 0) - (first?.right ?? 0)).toBeCloseTo(50, 1);
    expect(getComputedStyle(at.content).paddingInlineEnd).toBe("50px");
  });

  it("loses to an unlayered app rule", () => {
    const style = document.createElement("style");
    style.dataset.test = "";
    style.textContent = "[data-marquee-content] { animation: none; }";
    document.head.append(style);
    expect(scene().content.getAnimations()).toHaveLength(0);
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
    const at = scene(
      <NavProvider plugins={[spatialPlugin({ mode: "app" })]}>
        <Capture />
        {strip()}
      </NavProvider>,
    );
    await settle();
    fire(() => at.button.focus());
    fire(() => (input as InputSystem | null)?.emit({ intent: "select", source: "gamepad" }));
    await settle();
    expect(at.button.getAttribute("aria-pressed")).toBe("true");
    expect(states(at)).toEqual(PAUSED);
  });
});
