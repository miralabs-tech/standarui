import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, server, userEvent } from "vitest/browser";
import { BarChart } from "../../../src/components/bar-chart/composed";
import type { InputSystem } from "../../../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../../../src/nav";
import {
  expectNoAxeViolations,
  fire,
  mount,
  realKey,
  settle,
  twoFrames,
  unmountAll,
  waitFor,
} from "../../render-harness";

declare module "vitest/browser" {
  interface BrowserCommands {
    mouse: (
      steps: readonly { type: "move" | "down" | "up"; x: number; y: number }[],
    ) => Promise<void>;
    touch: (
      steps: readonly { type: "start" | "move" | "end"; x: number; y: number }[],
    ) => Promise<void>;
  }
}

const DATA = [
  { day: "Mon", done: 4, planned: 6 },
  { day: "Tue", done: null, planned: 6 },
  { day: "Wed", done: 7, planned: 0 },
];

const SERIES = [
  { key: "done", label: "Done" },
  { key: "planned", label: "Planned" },
] as const;

function Chart(props: {
  readonly dir?: "rtl" | undefined;
  readonly data?: typeof DATA;
  readonly onActiveChange?: (details: unknown) => void;
}) {
  return (
    <main>
      <style>{`
        [data-part~="bar-chart:root"] { position: relative; width: 300px; }
        [data-part~="bar-chart:plot"] { display: block; width: 300px; height: 150px; }
        [data-part~="bar-chart:tooltip"] { position: absolute; top: 160px; left: 0; }
        [data-state="closed"] { visibility: hidden; }
      `}</style>
      <button type="button">before</button>
      <BarChart data={DATA} {...props} label="Tasks" category="day" series={SERIES} />
      <button type="button">after</button>
    </main>
  );
}

const bar = (container: HTMLElement, name: string): SVGRectElement => {
  const node = container.querySelector<SVGRectElement>(`rect[aria-label="${name}"]`);
  if (node === null) throw new Error(`no bar "${name}"`);
  return node;
};

const tooltip = (container: HTMLElement): HTMLElement =>
  container.querySelector('[data-part~="bar-chart:tooltip"]') as HTMLElement;

const focused = (): string | null => document.activeElement?.getAttribute("aria-label") ?? null;

afterEach(() => {
  unmountAll();
});

describe("BarChart", () => {
  it("passes axe, at rest and with a tooltip open", async () => {
    const { container } = mount(<Chart />);
    await settle();
    await expectNoAxeViolations(container);

    fire(() => bar(container, "Mon, Done, 4").focus());
    await settle();
    await expectNoAxeViolations(container);
  });

  it("is one tab stop, and remembers the last bar", async () => {
    const { container } = mount(<Chart />);
    await settle();
    fire(() => container.querySelector("button")?.focus());

    await realKey("{Tab}");
    expect(focused()).toBe("Mon, Done, 4");
    await realKey("{ArrowRight}");
    expect(focused()).toBe("Tue, Planned, 6");
    await realKey("{Tab}");
    expect(document.activeElement?.textContent).toBe("after");
    await realKey("{Shift>}{Tab}{/Shift}");
    expect(focused()).toBe("Tue, Planned, 6");
  });

  it("walks groups and series over missing bars without wrapping", async () => {
    const { container } = mount(<Chart />);
    await settle();
    fire(() => bar(container, "Mon, Done, 4").focus());

    for (const [key, name] of [
      ["{ArrowLeft}", "Mon, Done, 4"],
      ["{ArrowDown}", "Mon, Planned, 6"],
      ["{ArrowRight}", "Tue, Planned, 6"],
      ["{ArrowUp}", "Tue, Planned, 6"],
      ["{End}", "Wed, Planned, 0"],
      ["{ArrowRight}", "Wed, Planned, 0"],
      ["{Home}", "Mon, Planned, 6"],
    ] as const) {
      await realKey(key);
      expect(focused(), key).toBe(name);
    }
  });

  it("mirrors left and right in rtl", async () => {
    const { container } = mount(<Chart dir="rtl" />);
    await settle();
    fire(() => bar(container, "Mon, Planned, 6").focus());

    await realKey("{ArrowLeft}");
    expect(focused()).toBe("Tue, Planned, 6");
  });

  it.each([
    ["a focused bar loses its value", "focus", [{ day: "Mon", done: null, planned: 6 }]],
    ["a hovered bar loses its row", "click", []],
  ] as const)("closes the tooltip once when %s", async (_, gesture, data) => {
    const onActiveChange = vi.fn();
    const handle = mount(<Chart onActiveChange={onActiveChange} />);
    await settle();
    const first = bar(handle.container, "Mon, Done, 4");
    fire(() => {
      if (gesture === "focus") first.focus();
      else first.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle();
    handle.render(<Chart data={[...DATA]} onActiveChange={onActiveChange} />);
    await settle();
    expect(tooltip(handle.container).getAttribute("data-state")).toBe("open");

    handle.render(<Chart data={[...data]} onActiveChange={onActiveChange} />);
    await settle();
    expect(onActiveChange.mock.calls).toEqual([[{ index: 0, seriesKey: "done" }], [null]]);
    const pressed = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    fire(() => document.body.dispatchEvent(pressed));
    expect(pressed.defaultPrevented).toBe(false);

    handle.render(<Chart onActiveChange={onActiveChange} />);
    await settle();
    expect(tooltip(handle.container).getAttribute("data-state")).toBe("closed");
  });

  it("shows the tooltip on focus and closes it on Escape without moving the focus", async () => {
    const onActiveChange = vi.fn();
    const { container } = mount(<Chart onActiveChange={onActiveChange} />);
    await settle();
    fire(() => bar(container, "Mon, Done, 4").focus());
    await settle();

    expect(tooltip(container).getAttribute("data-state")).toBe("open");
    expect(tooltip(container).textContent).toBe("Mon Done 4");
    expect(tooltip(container).style.getPropertyValue("--sui-bar-chart-tooltip-x")).toMatch(/%$/);
    expect(onActiveChange).toHaveBeenLastCalledWith({ index: 0, seriesKey: "done" });

    await realKey("{Escape}");
    expect(tooltip(container).getAttribute("data-state")).toBe("closed");
    expect(focused()).toBe("Mon, Done, 4");
    expect(onActiveChange).toHaveBeenLastCalledWith(null);
  });

  it("keeps the tooltip while the pointer is on the bar or on the tooltip", async () => {
    const { container } = mount(<Chart />);
    await settle();

    await userEvent.hover(bar(container, "Wed, Done, 7"));
    expect(tooltip(container).getAttribute("data-state")).toBe("open");
    expect(bar(container, "Wed, Done, 7").hasAttribute("data-active")).toBe(true);
    expect(container.querySelector('g[data-index="2"]')?.hasAttribute("data-active")).toBe(true);

    await userEvent.hover(tooltip(container));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(tooltip(container).getAttribute("data-state")).toBe("open");

    await userEvent.hover(container.querySelector("button") as HTMLElement);
    await waitFor(() => expect(tooltip(container).getAttribute("data-state")).toBe("closed"));
  });

  const plotOf = (container: HTMLElement): Element =>
    container.querySelector('[data-part~="bar-chart:plot"]') as Element;

  const moveTo = async (container: HTMLElement, x: number, y: number): Promise<void> => {
    const box = plotOf(container).getBoundingClientRect();
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
    await commands.mouse([{ type: "move", x: box.left + x, y: box.top + y }]);
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    await settle();
  };

  const seen = (container: HTMLElement): string =>
    tooltip(container).getAttribute("data-state") === "open"
      ? (tooltip(container).textContent ?? "")
      : "closed";

  // The plot is 300 px wide: a column is 100 px, its two bars sit from 15 to 85.
  it.each([
    [undefined, [2, 40, 60, 98, 102, 150, 205]],
    ["rtl", [298, 260, 240, 202, 198, 150, 95]],
  ] as const)("reads the nearest bar from anywhere in its column, dir %s", async (dir, places) => {
    const { container } = mount(<Chart dir={dir} />);
    await settle();

    const read: string[] = [];
    for (const [step, x] of places.entries()) {
      await moveTo(container, x, step % 2 === 0 ? 3 : 146);
      read.push(seen(container));
    }

    expect(read).toEqual([
      "Mon Done 4",
      "Mon Done 4",
      "Mon Planned 6",
      "Mon Planned 6",
      "Tue Planned 6",
      "Tue Planned 6",
      "Wed Done 7",
    ]);
  });

  it("reads nothing over a group without any value", async () => {
    const data = [DATA[0], { day: "Tue", done: null, planned: null }, DATA[2]] as typeof DATA;
    const { container } = mount(<Chart data={data} />);
    await settle();

    await moveTo(container, 40, 5);
    expect(seen(container)).toBe("Mon Done 4");
    await moveTo(container, 150, 5);
    await waitFor(() => expect(seen(container)).toBe("closed"));
    await moveTo(container, 160, 80);
    expect(seen(container)).toBe("closed");
    await moveTo(container, 260, 5);
    expect(seen(container)).toBe("Wed Planned 0");
  });

  it("stays closed after Escape under a mouse at rest, and reads again once it moves", async () => {
    const { container } = mount(<Chart />);
    await settle();
    await moveTo(container, 60, 100);
    fire(() => bar(container, "Mon, Done, 4").focus());
    await settle();
    expect(seen(container)).toBe("Mon Done 4");

    await realKey("{Escape}");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(seen(container)).toBe("closed");

    await moveTo(container, 61, 101);
    expect(seen(container)).toBe("closed");
    await moveTo(container, 150, 100);
    expect(seen(container)).toBe("Tue Planned 6");
  });

  it("stays closed after Escape under a mouse that was there before the chart", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
    await commands.mouse([
      { type: "move", x: 5, y: 500 },
      { type: "move", x: 75, y: 130 },
    ]);
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const { container } = mount(<Chart />);
    await settle();
    fire(() => bar(container, "Mon, Done, 4").focus());
    await settle();
    await realKey("{Escape}");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(seen(container)).toBe("closed");
  });

  const slide = (node: Element, path: readonly (readonly [number, number])[]): void => {
    const box = node.getBoundingClientRect();
    const at = (type: string, [x, y]: readonly [number, number]): void =>
      fire(() => {
        node.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerId: 9,
            pointerType: "touch",
            isPrimary: true,
            clientX: box.left + x,
            clientY: box.top + y,
          }),
        );
      });
    const [first, ...rest] = path as [readonly [number, number], ...(readonly [number, number])[]];
    at("pointerdown", first);
    for (const point of rest) at("pointermove", point);
  };

  it("goes from one group to the next under a finger that slides sideways", async () => {
    const onActiveChange = vi.fn();
    const { container } = mount(<Chart onActiveChange={onActiveChange} />);
    await settle();

    slide(plotOf(container), [
      [40, 20],
      [43, 20],
    ]);
    expect(seen(container)).toBe("closed");
    slide(plotOf(container), [
      [40, 20],
      [48, 22],
      [60, 40],
      [150, 90],
      [230, 10],
    ]);
    expect(onActiveChange.mock.calls.map(([details]) => details)).toEqual([
      { index: 0, seriesKey: "done" },
      { index: 0, seriesKey: "planned" },
      { index: 1, seriesKey: "planned" },
      { index: 2, seriesKey: "done" },
    ]);
  });

  it("leaves a finger that slides down to the page", async () => {
    const { container } = mount(<Chart />);
    await settle();

    slide(plotOf(container), [
      [40, 20],
      [44, 40],
      [50, 90],
    ]);

    expect(seen(container)).toBe("closed");
    expect(getComputedStyle(plotOf(container)).touchAction).toBe("pan-y pinch-zoom");
  });

  it.skipIf(server.browser !== "chromium")(
    "is read by a real finger, and lets it scroll",
    async () => {
      const { container } = mount(
        <>
          <Chart />
          <div style={{ height: 3000 }} />
        </>,
      );
      await settle();
      const touch = async (
        steps: readonly (readonly ["start" | "move" | "end", number, number])[],
      ): Promise<void> => {
        const box = plotOf(container).getBoundingClientRect();
        globalThis.IS_REACT_ACT_ENVIRONMENT = false;
        await commands.touch(
          steps.map(([type, x, y]) => ({ type, x: box.left + x, y: box.top + y })),
        );
        await twoFrames();
        globalThis.IS_REACT_ACT_ENVIRONMENT = true;
        await settle();
      };

      await touch([
        ["start", 95, 4],
        ["end", 95, 4],
      ]);
      await waitFor(() => expect(seen(container)).toBe("Mon Planned 6"));

      await touch([
        ["start", 95, 10],
        ["move", 120, 10],
        ["move", 170, 12],
        ["move", 230, 12],
        ["end", 230, 12],
      ]);
      await waitFor(() => expect(seen(container)).toBe("Wed Done 7"));

      const before = window.scrollY;
      await touch([
        ["start", 150, 140],
        ["move", 150, 110],
        ["move", 150, 70],
        ["move", 150, 20],
        ["end", 150, 20],
      ]);
      await waitFor(() => expect(window.scrollY).toBeGreaterThan(before));
      expect(seen(container)).toBe("Wed Done 7");
      window.scrollTo(0, 0);
    },
  );

  it("shows on a tap and stays after the finger lifts", async () => {
    const { container } = mount(<Chart />);
    await settle();
    const target = bar(container, "Mon, Done, 4");
    const touch = { pointerType: "touch", bubbles: true };

    fire(() => {
      target.dispatchEvent(new PointerEvent("pointerover", touch));
      target.dispatchEvent(new PointerEvent("pointerenter", touch));
      target.dispatchEvent(new PointerEvent("pointerout", touch));
      target.dispatchEvent(new PointerEvent("pointerleave", touch));
      target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(tooltip(container).getAttribute("data-state")).toBe("open");
  });

  it("moves with the d-pad and leaves the chart at its edge", async () => {
    let input: InputSystem | null = null;
    function Capture() {
      const system = useInputSystem();
      useEffect(() => {
        input = system;
      }, [system]);
      return null;
    }
    const { container } = mount(
      <NavProvider plugins={[spatialPlugin()]}>
        <Capture />
        <Chart />
      </NavProvider>,
    );
    await settle();
    fire(() => bar(container, "Mon, Done, 4").focus());
    const press = async (intent: "moveDown" | "moveRight") => {
      fire(() => input?.emit({ intent, source: "gamepad" }));
      await settle();
    };

    await press("moveRight");
    expect(focused()).toBe("Tue, Planned, 6");
    await press("moveRight");
    expect(focused()).toBe("Wed, Planned, 0");
    await press("moveDown");
    await waitFor(() => expect(document.activeElement?.textContent).toBe("after"));
  });
});
