import { describe, expect, it } from "vitest";
import { connect } from "../../../src/components/check-mark/check-mark";
import { plainNormalizer } from "../node-harness";

describe("check-mark", () => {
  it("says whether it is drawn and is decoration without a label", () => {
    const api = connect({}, plainNormalizer);
    expect(api.getRootProps()["data-state"]).toBe("blank");
    expect(api.getRootProps()["aria-hidden"]).toBe("true");
    expect(api.getRootProps().role).toBeUndefined();
    expect(api.getPathProps().pathLength).toBe(1);
    expect(connect({ drawn: true }, plainNormalizer).getRootProps()["data-state"]).toBe("drawn");
  });

  it("is an image once named", () => {
    const root = connect({ label: "Saved" }, plainNormalizer).getRootProps();
    expect(root.role).toBe("img");
    expect(root["aria-label"]).toBe("Saved");
    expect(root["aria-hidden"]).toBeUndefined();
  });
});
