import { describe, expect, it } from "vitest";
import { connect } from "../../../src/components/icon-swap/icon-swap";
import { plainNormalizer } from "../node-harness";

describe("icon-swap", () => {
  it("marks the shown icon and hides all of them from assistive technology", () => {
    const from = connect({}, plainNormalizer);
    const to = connect({ swapped: true }, plainNormalizer);
    expect(from.getRootProps()["data-state"]).toBe("from");
    expect(from.getFromProps()["data-active"]).toBe("");
    expect(from.getToProps()["data-active"]).toBeUndefined();
    expect(to.getRootProps()["data-state"]).toBe("to");
    expect(to.getToProps()["data-active"]).toBe("");
    for (const props of [to.getRootProps(), to.getFromProps(), to.getToProps()]) {
      expect(props["aria-hidden"]).toBe("true");
    }
  });
});
