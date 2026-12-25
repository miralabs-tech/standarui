import { afterEach, describe, expect, it } from "vitest";
import { DistributionBar } from "../../../src/components/distribution-bar/composed";
import { expectNoAxeViolations, mount, settle, unmountAll } from "../../render-harness";

const SEGMENTS = [
  { key: "stable", label: "Stable", value: 3 },
  { key: "gone", label: "Gone", value: 0 },
  { key: "serious", label: "Serious", value: 1 },
];

afterEach(() => {
  unmountAll();
});

describe("DistributionBar", () => {
  it("draws the segments, writes the channels and keeps every legend entry", async () => {
    const { container } = mount(
      <main>
        <DistributionBar label="Patients" segments={SEGMENTS} />
      </main>,
    );
    await settle();
    const segments = [
      ...container.querySelectorAll<SVGRectElement>('[data-part~="distribution-bar:segment"]'),
    ];

    expect(segments).toHaveLength(2);
    expect(segments[1]?.hasAttribute("data-last")).toBe(true);
    expect(segments[1]?.style.getPropertyValue("--sui-distribution-bar-start")).toBe("75%");
    expect(container.querySelectorAll("li")).toHaveLength(3);
    expect(container.querySelector("desc")?.textContent).toContain("Stable 3 (75%)");
    await expectNoAxeViolations(container);
  });

  it("stretches with its box", async () => {
    const { container } = mount(
      <DistributionBar label="Patients" segments={SEGMENTS} style={{ width: 200 }} />,
    );
    const svg = container.querySelector("svg") as SVGSVGElement;
    svg.style.width = "100%";
    const first = container.querySelector("rect") as SVGRectElement;
    const before = first.getBoundingClientRect().width;
    (container.querySelector('[data-part~="distribution-bar:root"]') as HTMLElement).style.width =
      "400px";
    await settle();

    expect(first.getBoundingClientRect().width).toBeCloseTo(before * 2, 0);
  });
});
