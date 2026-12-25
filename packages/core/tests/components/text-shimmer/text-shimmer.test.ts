import { describe, expect, it } from "vitest";
import { connect } from "../../../src/components/text-shimmer/text-shimmer";
import { plainNormalizer } from "../node-harness";

const stateOf = (active: boolean | undefined, paused?: boolean): unknown =>
  connect({ active }, plainNormalizer, paused).getRootProps()["data-state"];

describe("text-shimmer connect", () => {
  it("is active only when asked and not paused", () => {
    expect(stateOf(true)).toBe("active");
    expect(stateOf(true, true)).toBe("still");
    expect(stateOf(false)).toBe("still");
    expect(stateOf(undefined)).toBe("still");
  });
});
