import { describe, expect, it } from "vitest";
import { plainNormalizer } from "../node-harness";
import { connect } from "./text-shimmer";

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
