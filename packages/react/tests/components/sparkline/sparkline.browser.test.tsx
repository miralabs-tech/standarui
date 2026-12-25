import { afterEach, describe, expect, it } from "vitest";
import { Sparkline } from "../../../src/components/sparkline/composed";
import { expectNoAxeViolations, mount, settle, unmountAll } from "../../render-harness";

afterEach(() => {
  unmountAll();
});

describe("Sparkline", () => {
  it("draws bars that stretch with the box", async () => {
    const { container } = mount(
      <main>
        <Sparkline label="Week" values={[2, null, 4]} style={{ width: 200, height: 40 }} />
      </main>,
    );
    const svg = container.querySelector("svg") as SVGSVGElement;
    const bars = () => [...container.querySelectorAll('[data-part~="sparkline:bar"]')];

    expect(bars()).toHaveLength(2);
    const narrow = bars()[0]?.getBoundingClientRect().width ?? 0;
    svg.style.width = "400px";
    await settle();
    expect(bars()[0]?.getBoundingClientRect().width).toBeCloseTo(narrow * 2, 0);
    await expectNoAxeViolations(container);
  });

  it("mirrors under an inherited rtl direction", async () => {
    const { container } = mount(
      <div dir="rtl">
        <Sparkline label="Week" values={[2, 4]} />
      </div>,
    );
    await settle();

    const first = container.querySelector('[data-index="0"]');
    expect(first?.getAttribute("x")).toBe("60%");
  });

  it("draws the line in its own stretched box", async () => {
    const { container } = mount(
      <main>
        <Sparkline label="Trend" variant="line" values={[1, 3, 2]} />
      </main>,
    );
    const line = container.querySelector('[data-part~="sparkline:line"]');

    expect(line?.getAttribute("vector-effect")).toBe("non-scaling-stroke");
    expect(line?.parentElement?.getAttribute("viewBox")).toBe("0 0 100 100");
    await expectNoAxeViolations(container);
  });
});
