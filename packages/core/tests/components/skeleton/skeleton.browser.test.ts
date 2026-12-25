import { afterEach, describe, expect, it } from "vitest";
import { connect } from "../../../src/components/skeleton/skeleton.connect";
import { machine } from "../../../src/components/skeleton/skeleton.machine";
import type { SkeletonApi, SkeletonSchema } from "../../../src/components/skeleton/skeleton.types";
import { type ApplyProps, type DomPropTypes, mountMachine, unmountAll } from "../harness";

type Api = SkeletonApi<DomPropTypes>;

afterEach(() => {
  unmountAll();
});

describe("skeleton in a page", () => {
  it("runs the delay and the minimum off the root's window", async () => {
    const harness = mountMachine<SkeletonSchema, Api>({
      machine,
      connect,
      id: "s1",
      props: { loading: true, delay: 20, minDuration: 60 },
      html: `<div data-slot="root"><div data-slot="placeholder"></div></div>`,
      paint(host: HTMLElement, api: Api, apply: ApplyProps): void {
        const put = (slot: string, values: Record<string, unknown>): void => {
          const node = host.querySelector(`[data-slot="${slot}"]`);
          if (node !== null) apply(node, values);
        };
        put("root", api.getRootProps());
        put("placeholder", api.getPlaceholderProps());
      },
    });
    const placeholder = harness.part("placeholder");

    expect(placeholder.style.visibility).toBe("hidden");
    await expect.poll(() => harness.service.state.get()).toBe("visible");
    expect(placeholder.style.visibility).toBe("");
    harness.setProps({ loading: false });
    expect(harness.service.state.get()).toBe("settling");
    await expect.poll(() => harness.service.state.get()).toBe("ready");
    expect(harness.part("root").hasAttribute("aria-busy")).toBe(false);
  });
});
