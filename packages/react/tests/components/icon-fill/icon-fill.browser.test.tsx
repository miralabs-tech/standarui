import { afterEach, describe, expect, it } from "vitest";
import { IconFill } from "../../../src/components/icon-fill/composed";
import { expectNoAxeViolations, mount, queryPart, unmountAll } from "../../render-harness";

afterEach(() => {
  unmountAll();
});

describe("IconFill", () => {
  it("writes the channel and follows its value", async () => {
    const view = (value: number) => (
      <IconFill value={value} label="Storage used" outline={<svg />} fill={<svg />} />
    );
    const handle = mount(view(0.6));
    const root = queryPart(handle.container, "root") as HTMLElement;

    expect(root.style.getPropertyValue("--sui-icon-fill")).toBe("60%");
    expect(root.getAttribute("aria-valuetext")).toBe("60%");

    handle.render(view(1));
    expect(root.style.getPropertyValue("--sui-icon-fill")).toBe("100%");
    await expectNoAxeViolations(handle.container);
  });
});
