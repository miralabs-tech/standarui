import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connect } from "../../../src/components/skeleton/skeleton.connect";
import { machine } from "../../../src/components/skeleton/skeleton.machine";
import type {
  SkeletonApi,
  SkeletonMachineProps,
  SkeletonSchema,
} from "../../../src/components/skeleton/skeleton.types";
import { createService } from "../../../src/machine/service";
import { createReactivityRoot } from "../../../src/reactivity";
import { connectWithoutDom, type PlainPropTypes, plainNormalizer } from "../node-harness";

type Api = SkeletonApi<PlainPropTypes>;

function start(initial: SkeletonMachineProps) {
  let props = initial;
  const reactivity = createReactivityRoot();
  const page = {
    getElementById: () => ({ ownerDocument: { defaultView: globalThis } }),
  };
  const service = createService(machine, reactivity.adapter, {
    id: "s1",
    getRootNode: () => page as unknown as Document,
    props: () => props,
  });
  service.start();

  return {
    service,
    api: (): Api => connect(service, plainNormalizer),
    state: () => service.state.get(),
    loading(loading: boolean): void {
      props = { ...props, loading };
      reactivity.flush();
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("skeleton without a DOM", () => {
  it("connects on a server, ready or pending from the props alone", () => {
    const build = (props: SkeletonMachineProps) =>
      connectWithoutDom<SkeletonSchema, Api>({ machine, connect, props }).api();

    expect(build({ loading: false }).status).toBe("ready");
    expect(build({ loading: true }).status).toBe("pending");
    expect(build({ loading: true, delay: 0 }).status).toBe("visible");
    expect(build({ loading: true }).getPlaceholderProps().style).toEqual({
      visibility: "hidden",
    });
    expect(build({ loading: true }).getRootProps()["aria-busy"]).toBe("true");
    expect(build({ loading: false }).getRootProps()["aria-busy"]).toBeUndefined();
  });

  it("never shows a load shorter than the delay", () => {
    const onVisibleChange = vi.fn();
    const skeleton = start({ loading: true, label: "Loading", onVisibleChange });

    vi.advanceTimersByTime(199);
    expect(skeleton.state()).toBe("pending");
    expect(skeleton.api().announcement).toBe("");
    skeleton.loading(false);

    expect(skeleton.state()).toBe("ready");
    expect(skeleton.api().placeholderShown).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    expect(onVisibleChange).not.toHaveBeenCalled();
  });

  it("shows after the delay and holds for the minimum", () => {
    const onVisibleChange = vi.fn();
    const skeleton = start({ loading: true, label: "Loading", onVisibleChange });

    vi.advanceTimersByTime(200);
    expect(skeleton.state()).toBe("visible");
    expect(skeleton.api().announcement).toBe("Loading");
    expect(skeleton.api().getPlaceholderProps().style).toBeUndefined();

    skeleton.loading(false);
    expect(skeleton.state()).toBe("settling");
    expect(skeleton.api().announcement).toBe("Loading");
    vi.advanceTimersByTime(399);
    expect(skeleton.state()).toBe("settling");
    vi.advanceTimersByTime(1);

    expect(skeleton.state()).toBe("ready");
    expect(skeleton.api().announcement).toBe("");
    expect(skeleton.api().placeholderShown).toBe(true);
    expect(onVisibleChange.mock.calls).toEqual([[{ visible: true }], [{ visible: false }]]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("leaves at once when the minimum already passed", () => {
    const skeleton = start({ loading: true });

    vi.advanceTimersByTime(600);
    expect(skeleton.state()).toBe("visible");
    skeleton.loading(false);

    expect(skeleton.state()).toBe("ready");
  });

  it("goes back to visible from settling without re-arming the minimum", () => {
    const skeleton = start({ loading: true });

    vi.advanceTimersByTime(300);
    skeleton.loading(false);
    skeleton.loading(true);
    expect(skeleton.state()).toBe("visible");
    vi.advanceTimersByTime(300);
    skeleton.loading(false);

    expect(skeleton.state()).toBe("ready");
  });

  it("shows at once with no delay, and never holds with no minimum", () => {
    const immediate = start({ loading: false, delay: 0, minDuration: 0 });

    immediate.loading(true);
    expect(immediate.state()).toBe("visible");
    immediate.loading(false);

    expect(immediate.state()).toBe("ready");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("arms the minimum for a load visible from the start", () => {
    const skeleton = start({ loading: true, delay: 0 });

    skeleton.loading(false);
    expect(skeleton.state()).toBe("settling");
    vi.advanceTimersByTime(400);

    expect(skeleton.state()).toBe("ready");
  });

  it("leaves no stray timer when loading flips quickly or the service stops", () => {
    const skeleton = start({ loading: false });

    for (let turn = 0; turn < 10; turn++) {
      skeleton.loading(true);
      skeleton.loading(false);
    }
    expect(vi.getTimerCount()).toBe(0);

    skeleton.loading(true);
    skeleton.service.stop();
    expect(vi.getTimerCount()).toBe(0);

    const held = start({ loading: true, delay: 0 });
    held.loading(false);
    held.service.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("describes blocks and lines", () => {
    const api = start({ loading: false }).api();

    expect(api.getBlockProps()["data-shape"]).toBe("text");
    expect(api.getBlockProps({ shape: "circle" })["data-shape"]).toBe("circle");
    expect(api.getLineProps({ index: 0, lines: 1 })["data-last"]).toBeUndefined();
    expect(api.getLineProps({ index: 0, lines: 2 })["data-last"]).toBeUndefined();
    expect(api.getLineProps({ index: 1, lines: 2 })["data-last"]).toBe("");
  });
});
