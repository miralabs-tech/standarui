import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { BarChart } from "../../../src/components/bar-chart/composed";
import type { InputSystem } from "../../../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../../../src/nav";
import {
  expectNoAxeViolations,
  fire,
  mount,
  realKey,
  settle,
  unmountAll,
  waitFor,
} from "../../render-harness";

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
  readonly dir?: "rtl";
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
      <BarChart {...props} label="Tasks" data={DATA} category="day" series={SERIES} />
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
    expect(focused()).toBe("Wed, Done, 7");
    await realKey("{Tab}");
    expect(document.activeElement?.textContent).toBe("after");
    await realKey("{Shift>}{Tab}{/Shift}");
    expect(focused()).toBe("Wed, Done, 7");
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
    expect(focused()).toBe("Wed, Done, 7");
    await press("moveDown");
    expect(focused()).toBe("Wed, Planned, 0");
    await press("moveDown");
    await waitFor(() => expect(document.activeElement?.textContent).toBe("after"));
  });
});
