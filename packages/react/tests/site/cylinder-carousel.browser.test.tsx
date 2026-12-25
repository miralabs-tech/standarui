import { act, type ReactNode, useEffect } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import "../../../core/src/site/cylinder-carousel.css";
import type { InputSystem } from "../../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../../src/nav";
import { CylinderCarousel, type CylinderCarouselProps } from "../../src/site/cylinder-carousel";
import {
  expectNoAxeViolations,
  fire,
  mount,
  realKey,
  settle,
  twoFrames,
  unmountAll,
} from "../render-harness";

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

const NAMES = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot"];

const slidesOf = (names: readonly string[]): ReactNode =>
  names.map((name) => (
    <div key={name} style={{ height: 100 }}>
      <a href={`#${name}`} tabIndex={0} style={{ display: "block", height: 100 }}>
        {name}
      </a>
    </div>
  ));

const carousel = (props: Partial<CylinderCarouselProps> = {}, names: readonly string[] = NAMES) => (
  <CylinderCarousel label="Products" prevLabel="Previous" nextLabel="Next" {...props}>
    {props.children ?? slidesOf(names)}
  </CylinderCarousel>
);

interface Scene {
  readonly root: HTMLElement;
  readonly ring: HTMLElement;
  readonly prev: HTMLButtonElement;
  readonly next: HTMLButtonElement;
}

function parts(container: HTMLElement): Scene {
  const find = <E extends HTMLElement>(selector: string): E =>
    container.querySelector(selector) as E;
  return {
    root: find("[data-cylinder-carousel]"),
    ring: find("[data-cylinder-carousel-ring]"),
    prev: find<HTMLButtonElement>("[data-cylinder-carousel-prev]"),
    next: find<HTMLButtonElement>("[data-cylinder-carousel-next]"),
  };
}

function scene(node: ReactNode = carousel(), dir: "ltr" | "rtl" = "ltr", width = 400): Scene {
  const handle = mount(
    <div dir={dir} style={{ width }}>
      {node}
    </div>,
  );
  return parts(handle.container);
}

const items = ({ ring }: Scene): HTMLElement[] => [...ring.children] as HTMLElement[];

const turnOf = ({ ring }: Scene): string =>
  ring.style.getPropertyValue("--sui-cylinder-carousel-turn");

const places = (at: Scene): (string | null)[] =>
  items(at).map((item) => item.getAttribute("data-cylinder-carousel-item"));

const currentOf = (at: Scene): number =>
  items(at).findIndex((item) => item.getAttribute("aria-current") === "true");

const linkOf = (at: Scene, index: number): HTMLAnchorElement =>
  items(at)[index]?.querySelector("a") as HTMLAnchorElement;

function finish({ ring }: Scene): void {
  getComputedStyle(ring).getPropertyValue("--sui-cylinder-carousel-turn");
  for (const run of ring.getAnimations()) run.finish();
}

function press(at: Scene, button: HTMLButtonElement): void {
  finish(at);
  fire(() => button.click());
  finish(at);
}

const centre = (node: Element): number => {
  const box = node.getBoundingClientRect();
  return box.x + box.width / 2;
};

function expectList(at: Scene): void {
  const frame = at.ring.getBoundingClientRect();
  for (const item of items(at)) {
    const box = item.getBoundingClientRect();
    expect(getComputedStyle(item).transform).toBe("none");
    expect(getComputedStyle(item).opacity).toBe("1");
    expect(box.left).toBeGreaterThanOrEqual(frame.left - 0.5);
    expect(box.right).toBeLessThanOrEqual(frame.right + 0.5);
  }
  expect(getComputedStyle(at.prev).display).toBe("none");
  expect(getComputedStyle(at.next).display).toBe("none");
}

function unlayered(rule: string): void {
  const style = document.createElement("style");
  style.dataset.test = "";
  style.textContent = rule;
  document.head.append(style);
}

describe("cylinder carousel", () => {
  it.each(["full", "reduced"])("is axe clean with motion %s", async (motion) => {
    const handle = mount(<div data-motion={motion}>{carousel()}</div>);
    finish(parts(handle.container));
    await expectNoAxeViolations(handle.container);
  });

  it("has every slide read once, and the current one says so", async () => {
    const handle = mount(carousel());
    handle.container.id = "cylinder-carousel";
    const at = parts(handle.container);
    const snapshot = await commands.ariaSnapshot("#cylinder-carousel");
    expect(snapshot).toContain('group "Products"');
    expect(snapshot).toContain('button "Previous"');
    expect(snapshot).toContain('button "Next"');
    for (const name of NAMES) expect(snapshot.split(`link "${name}"`)).toHaveLength(2);
    expect(items(at).map((item) => item.getAttribute("aria-current"))).toEqual([
      "true",
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  it("is a list in server HTML, with no style attribute", () => {
    const html = renderToString(carousel());
    expect(html).toContain('data-cylinder-carousel="list"');
    expect(html).toContain('data-cylinder-carousel-item=""');
    expect(html).not.toContain("aria-current");
    expect(html).not.toMatch(/\sstyle="--/);
  });

  it.each(["defaultIndex", "index"] as const)(
    "does not turn when server HTML hydrates with %s",
    async (by) => {
      const element = carousel({ [by]: 2 });
      const host = document.createElement("div");
      host.style.width = "400px";
      host.innerHTML = renderToString(element);
      document.body.append(host);
      await twoFrames();
      const root = await act(async () => hydrateRoot(host, element));
      const at = parts(host);
      expect(at.root.getAttribute("data-cylinder-carousel")).toBe("cylinder");
      const turn = getComputedStyle(at.ring).getPropertyValue("--sui-cylinder-carousel-turn");
      expect(at.ring.getAnimations()).toHaveLength(0);
      expect(turn).toBe("2");
      act(() => root.unmount());
    },
  );

  it("goes past both ends by the shortest way", () => {
    const onIndexChange = vi.fn();
    const onPress = vi.fn();
    const at = scene(carousel({ onIndexChange, parts: { next: { onPress } } }));
    expect(at.root.getAttribute("data-cylinder-carousel")).toBe("cylinder");
    expect(turnOf(at)).toBe("0");
    press(at, at.prev);
    expect(turnOf(at)).toBe("-1");
    expect(currentOf(at)).toBe(5);
    press(at, at.next);
    press(at, at.next);
    expect(turnOf(at)).toBe("1");
    expect(currentOf(at)).toBe(1);
    expect(onIndexChange.mock.calls).toEqual([[{ index: 5 }], [{ index: 0 }], [{ index: 1 }]]);
    expect(onPress).toHaveBeenCalledTimes(2);
    for (let step = 0; step < 5; step++) press(at, at.next);
    expect(turnOf(at)).toBe("6");
    expect(currentOf(at)).toBe(0);
  });

  it("starts on defaultIndex", () => {
    const at = scene(carousel({ defaultIndex: 3 }));
    expect(currentOf(at)).toBe(3);
    expect(turnOf(at)).toBe("3");
    press(at, at.next);
    expect(currentOf(at)).toBe(4);
  });

  it("leaves a controlled value to the app, and jumps by the shortest way", () => {
    const onIndexChange = vi.fn();
    const handle = mount(carousel({ index: 0, onIndexChange }));
    const at = parts(handle.container);
    press(at, at.next);
    expect(onIndexChange.mock.calls).toEqual([[{ index: 1 }]]);
    expect(currentOf(at)).toBe(0);
    act(() => handle.render(carousel({ index: 4, onIndexChange })));
    expect(turnOf(at)).toBe("-2");
    expect(currentOf(at)).toBe(4);
    press(at, at.next);
    expect(onIndexChange.mock.calls.at(-1)).toEqual([{ index: 5 }]);
    act(() => handle.render(carousel({ index: 5, onIndexChange })));
    expect(turnOf(at)).toBe("-1");
  });

  it.each([0, 1, 2, 3])("holds %i slides", (count) => {
    const onIndexChange = vi.fn();
    const at = scene(carousel({ onIndexChange }, NAMES.slice(0, count)));
    expect(items(at)).toHaveLength(count);
    press(at, at.next);
    press(at, at.prev);
    press(at, at.prev);
    const last = count - 1;
    expect(onIndexChange.mock.calls).toEqual(
      count < 2 ? [] : [[{ index: 1 }], [{ index: 0 }], [{ index: last }]],
    );
    expect(currentOf(at)).toBe(last);
    expect(turnOf(at)).toBe(count < 2 ? "0" : "-1");
  });

  it("follows the slides that are added and removed", () => {
    const handle = mount(carousel({ defaultIndex: 4 }));
    const at = parts(handle.container);
    const written = (): string[] =>
      items(at).map((item) => item.style.getPropertyValue("--sui-cylinder-carousel-index"));
    act(() => handle.render(carousel({ defaultIndex: 4 }, NAMES.slice(0, 3))));
    expect(at.ring.style.getPropertyValue("--sui-cylinder-carousel-count")).toBe("3");
    expect(written()).toEqual(["0", "1", "2"]);
    expect(currentOf(at)).toBe(1);
    act(() => handle.render(carousel({ defaultIndex: 4 }, ["Golf", ...NAMES])));
    expect(at.ring.style.getPropertyValue("--sui-cylinder-carousel-count")).toBe("7");
    expect(written()).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
    expect(currentOf(at)).toBe(4);
  });

  it("gives each of six slides its place", () => {
    const at = scene();
    expect(places(at)).toEqual(["current", "side", "behind", "behind", "behind", "side"]);
  });

  it.each(["ltr", "rtl"] as const)("stands its slides on a cylinder, in %s", (dir) => {
    const at = scene(carousel(), dir);
    finish(at);
    const [first, second] = items(at) as [HTMLElement, HTMLElement];
    expect(centre(first)).toBeCloseTo(centre(at.ring), 0);
    const box = first.getBoundingClientRect();
    expect(first.contains(document.elementFromPoint(centre(first), box.y + box.height / 2))).toBe(
      true,
    );
    expect((centre(second) - centre(first)) * (dir === "ltr" ? 1 : -1)).toBeGreaterThan(20);
    expect(items(at).map((item) => getComputedStyle(item).opacity)).toEqual([
      "1",
      "1",
      "0",
      "0",
      "0",
      "1",
    ]);
    press(at, at.next);
    expect(centre(second)).toBeCloseTo(centre(at.ring), 0);
  });

  it("follows the nearest dir, ltr inside rtl", () => {
    const at = scene(<div dir="ltr">{carousel()}</div>, "rtl");
    finish(at);
    const [first, second] = items(at) as [HTMLElement, HTMLElement];
    expect(centre(second) - centre(first)).toBeGreaterThan(20);
  });

  it("does not widen the page from a narrow ring", () => {
    const at = scene(carousel(), "ltr", 260);
    finish(at);
    const page = document.documentElement;
    expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
  });

  it.each(["ltr", "rtl"] as const)("is turned by the arrow keys, in %s", async (dir) => {
    const at = scene(carousel(), dir);
    fire(() => at.next.focus());
    await realKey(dir === "ltr" ? "{ArrowRight}" : "{ArrowLeft}");
    expect(turnOf(at)).toBe("1");
    await realKey(dir === "ltr" ? "{ArrowLeft}" : "{ArrowRight}");
    await realKey(dir === "ltr" ? "{ArrowLeft}" : "{ArrowRight}");
    expect(turnOf(at)).toBe("-1");
    await realKey("{Shift>}{ArrowRight}{/Shift}");
    await realKey("{Control>}{ArrowLeft}{/Control}");
    expect(turnOf(at)).toBe("-1");
  });

  it("leaves the arrows to a text field of a slide", async () => {
    const at = scene(
      carousel({
        children: NAMES.map((name) => <input key={name} aria-label={name} defaultValue="text" />),
      }),
    );
    const field = items(at)[0]?.querySelector("input") as HTMLInputElement;
    fire(() => field.focus());
    await realKey("{ArrowRight}");
    await realKey("{ArrowLeft}");
    expect(turnOf(at)).toBe("0");
  });

  it("moves one step for one arrow key or one gamepad move under NavProvider", async () => {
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
        {carousel()}
      </NavProvider>,
    );
    await settle();
    fire(() => at.next.focus());
    await realKey("{ArrowRight}");
    expect(turnOf(at)).toBe("1");
    fire(() => (input as InputSystem | null)?.emit({ intent: "moveRight", source: "gamepad" }));
    await settle();
    expect(turnOf(at)).toBe("2");
    fire(() => (input as InputSystem | null)?.emit({ intent: "moveLeft", source: "gamepad" }));
    await settle();
    expect(turnOf(at)).toBe("1");
  });

  it("brings the slide that takes the keyboard focus to the front", async () => {
    const at = scene(carousel({ defaultIndex: 3 }));
    fire(() => at.next.focus());
    expect(places(at)[0]).toBe("behind");
    await realKey("{Tab}");
    expect(document.activeElement).toBe(linkOf(at, 0));
    expect(currentOf(at)).toBe(0);
    await realKey("{Tab}");
    expect(currentOf(at)).toBe(1);
  });

  it("brings a clicked side slide to the front without following its link", () => {
    const followed: boolean[] = [];
    const at = scene(
      carousel({
        children: NAMES.map((name) => (
          <a
            key={name}
            href={`#${name}`}
            style={{ display: "block", height: 100 }}
            onClick={(event) => {
              followed.push(event.defaultPrevented);
              event.preventDefault();
            }}
          >
            {name}
          </a>
        )),
      }),
    );
    finish(at);
    const side = linkOf(at, 1);
    const box = side.getBoundingClientRect();
    const right = Math.min(box.right, at.ring.getBoundingClientRect().right);
    const hit = document.elementFromPoint(right - 4, box.y + box.height / 2);
    expect(hit).toBe(side);
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    fire(() => side.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    expect(followed).toEqual([]);
    expect(currentOf(at)).toBe(1);
    finish(at);
    fire(() => side.click());
    expect(followed).toEqual([false]);
  });

  it.each(["data-motion", "system", "print"] as const)("is a plain list by %s", async (by) => {
    if (by === "system") await commands.emulateReducedMotion("reduce");
    if (by === "print") await commands.emulatePrint("print");
    unlayered("button { display: inline-flex; }");
    const at = scene(
      by === "data-motion" ? <div data-motion="reduced">{carousel()}</div> : carousel(),
    );
    expectList(at);
    if (by === "print") return;
    fire(() => linkOf(at, 0).focus());
    await realKey("{ArrowRight}");
    await realKey("{ArrowLeft}");
    await realKey("{ArrowLeft}");
    expect(turnOf(at)).toBe("0");
  });

  it("stands again under a nested data-motion full", async () => {
    await commands.emulateReducedMotion("reduce");
    const at = scene(<div data-motion="full">{carousel()}</div>);
    finish(at);
    expect(getComputedStyle(items(at)[1] as HTMLElement).transform).not.toBe("none");
    expect(getComputedStyle(at.next).display).not.toBe("none");
    press(at, at.next);
    expect(currentOf(at)).toBe(1);
  });

  it("is tuned by its variables", () => {
    const at = scene();
    finish(at);
    at.root.style.setProperty("--sui-cylinder-carousel-duration", "2s");
    at.root.style.setProperty("--sui-cylinder-carousel-perspective", "500px");
    at.root.style.setProperty("--sui-cylinder-carousel-width", "120px");
    expect(getComputedStyle(at.ring).perspective).toBe("500px");
    expect((items(at)[0] as HTMLElement).offsetWidth).toBe(120);
    fire(() => at.next.click());
    getComputedStyle(at.ring).getPropertyValue("--sui-cylinder-carousel-turn");
    expect(at.ring.getAnimations()[0]?.effect?.getComputedTiming().duration).toBe(2000);
  });

  it("loses to an unlayered app rule", () => {
    unlayered("[data-cylinder-carousel-ring] { perspective: none; }");
    unlayered("[data-cylinder-carousel-item] { opacity: 0.5; }");
    const at = scene();
    expect(getComputedStyle(at.ring).perspective).toBe("none");
    expect(getComputedStyle(items(at)[3] as HTMLElement).opacity).toBe("0.5");
  });
});
