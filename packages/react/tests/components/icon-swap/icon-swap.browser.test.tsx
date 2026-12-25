import { afterEach, describe, expect, it } from "vitest";
import { IconSwap } from "../../../src/components/icon-swap/composed";
import { expectNoAxeViolations, mount, queryPart, unmountAll } from "../../render-harness";

afterEach(() => {
  unmountAll();
});

describe("IconSwap", () => {
  it("keeps both icons mounted and marks the shown one", async () => {
    const view = (swapped: boolean) => (
      <main>
        <button type="button" aria-label="Play">
          <IconSwap swapped={swapped} from={<svg />} to={<svg />} />
        </button>
      </main>
    );
    const handle = mount(view(false));
    const from = queryPart(handle.container, "from");
    const to = queryPart(handle.container, "to");
    expect(from?.hasAttribute("data-active")).toBe(true);
    handle.render(view(true));
    expect(queryPart(handle.container, "from")).toBe(from);
    expect(to?.hasAttribute("data-active")).toBe(true);
    await expectNoAxeViolations(handle.container);
  });
});
