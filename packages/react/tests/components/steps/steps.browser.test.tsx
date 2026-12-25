import { afterEach, describe, expect, it } from "vitest";
import { Steps, type StepsComposedProps } from "../../../src/components/steps/composed";
import { expectNoAxeViolations, mount, queryPart, unmountAll } from "../../render-harness";

afterEach(() => {
  unmountAll();
});

const view = (
  steps: StepsComposedProps["steps"],
  renderStep?: StepsComposedProps["renderStep"],
) => (
  <main>
    <Steps
      label="Delivery"
      steps={steps}
      positionText={({ position, total, label }) => `Step ${position} of ${total}: ${label}`}
      stateText={(state) => `${state} step`}
      renderStep={renderStep}
    />
  </main>
);

const DRY_RUN: StepsComposedProps["steps"] = [
  { key: "commit", label: "Commit", state: "done", icon: <svg /> },
  { key: "dry", label: "Dry run", state: "current", value: 0.4 },
  { key: "push", label: "Push", state: "pending" },
];

const PUSH: StepsComposedProps["steps"] = [
  { key: "commit", label: "Commit", state: "done" },
  { key: "dry", label: "Dry run", state: "done" },
  { key: "push", label: "Push", state: "current" },
];

describe("Steps", () => {
  it("renders the parts and their tokens", async () => {
    const { container } = mount(view(DRY_RUN));
    const root = queryPart(container, "root") as HTMLElement;
    const list = container.querySelector("ol") as HTMLOListElement;
    const items = [...list.querySelectorAll("li")];

    expect(root.getAttribute("data-scope")).toBe("steps");
    expect(root.getAttribute("data-position")).toBe("2");
    expect(root.getAttribute("data-total")).toBe("3");
    expect(root.getAttribute("data-state")).toBe("current");
    expect(Number(root.style.getPropertyValue("--sui-steps-ratio"))).toBeCloseTo(1.4 / 3);
    expect(list.getAttribute("aria-label")).toBe("Delivery");
    expect(items.map((item) => item.getAttribute("data-state"))).toEqual([
      "done",
      "current",
      "pending",
    ]);
    expect(items.map((item) => item.getAttribute("data-index"))).toEqual(["0", "1", "2"]);
    expect(items.map((item) => item.getAttribute("aria-current"))).toEqual([null, "step", null]);
    expect(items[1]?.textContent).toBe("Dry run40%current step");
    expect(items[2]?.querySelector('[data-part~="steps:item-value"]')).toBeNull();
    expect(items[0]?.querySelector('[data-part~="steps:marker"] svg')).not.toBeNull();
    expect(
      items[0]?.querySelector('[data-part~="steps:marker"]')?.getAttribute("aria-hidden"),
    ).toBe("true");
    await expectNoAxeViolations(container);
  });

  it("changes the text of the same status node when a step advances", () => {
    const handle = mount(view(DRY_RUN));
    const status = handle.container.querySelector('[role="status"]') as HTMLElement;
    expect(status.textContent).toBe("Step 2 of 3: Dry run");

    handle.render(view(PUSH));

    expect(handle.container.querySelector('[role="status"]')).toBe(status);
    expect(status.textContent).toBe("Step 3 of 3: Push");
  });

  it("renders no status without a step", () => {
    const { container } = mount(view([]));

    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it("takes a custom step body", () => {
    const { container } = mount(
      view(DRY_RUN, (step, defaults) => (
        <>
          <b>{step.key}</b>
          {defaults}
        </>
      )),
    );

    expect(container.querySelector("li b")?.textContent).toBe("commit");
    expect(container.querySelectorAll('li [data-part~="steps:item-label"]')).toHaveLength(3);
  });
});
