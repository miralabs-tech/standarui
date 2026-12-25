import { afterEach, describe, expect, it } from "vitest";
import { NumberTicker } from "../../../src/components/number-ticker/composed";
import {
  expectNoAxeViolations,
  mount,
  queryPart,
  queryParts,
  unmountAll,
  waitFor,
} from "../../render-harness";

const digits = (container: HTMLElement): string[] =>
  queryParts(container, "digit").map((node) =>
    node.style.getPropertyValue("--sui-number-ticker-digit"),
  );

afterEach(() => {
  unmountAll();
});

describe("NumberTicker", () => {
  it("writes a channel on each place and keeps the node as the number grows", async () => {
    const handle = mount(<NumberTicker value={34} />);
    const units = queryParts(handle.container, "digit").at(-1);

    expect(digits(handle.container)).toEqual(["3", "4"]);
    expect(queryPart(handle.container, "root")?.hasAttribute("data-immediate")).toBe(true);
    expect(queryParts(handle.container, "cell")).toHaveLength(20);

    handle.render(<NumberTicker value={1256} />);

    expect(digits(handle.container)).toEqual(["1", "2", "5", "6"]);
    expect(queryParts(handle.container, "digit").at(-1)).toBe(units);
    expect(queryPart(handle.container, "root")?.getAttribute("data-direction")).toBe("up");
    expect(queryPart(handle.container, "root")?.hasAttribute("data-immediate")).toBe(false);
    expect(queryPart(handle.container, "visual")?.getAttribute("aria-hidden")).toBe("true");
    expect(queryPart(handle.container, "value")?.textContent).toBe("1,256");
    await expectNoAxeViolations(handle.container);
  });

  it("is immediate under reduced motion", () => {
    const view = (value: number) => (
      <div data-motion="reduced">
        <NumberTicker value={value} />
      </div>
    );
    const handle = mount(view(1));
    handle.render(view(2));

    expect(queryPart(handle.container, "root")?.hasAttribute("data-immediate")).toBe(true);
  });

  it("announces once the value has rested", async () => {
    const handle = mount(<NumberTicker value={1} announce />);
    const value = queryPart(handle.container, "value") as HTMLElement;

    handle.render(<NumberTicker value={2} announce />);
    handle.render(<NumberTicker value={3} announce />);

    expect(value.textContent).toBe("1");
    await waitFor(() => expect(value.textContent).toBe("3"));
    expect(value.getAttribute("aria-live")).toBe("polite");
    await expectNoAxeViolations(handle.container);
  });
});
