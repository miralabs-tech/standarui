import { afterEach, describe, expect, it } from "vitest";
import { expectNoAxeViolations, mount, queryPart, unmountAll } from "../../render-harness";
import { CheckMark } from "./composed";

afterEach(() => {
  unmountAll();
});

describe("CheckMark", () => {
  it("renders an svg path that a stylesheet can draw, and passes axe", async () => {
    const handle = mount(
      <main>
        <CheckMark />
        <CheckMark drawn label="Saved" />
      </main>,
    );
    const path = queryPart(handle.container, "path") as unknown as SVGPathElement;
    expect(path.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(path.getAttribute("pathLength")).toBe("1");
    expect(handle.container.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe(
      "Saved",
    );
    await expectNoAxeViolations(handle.container);
  });
});
