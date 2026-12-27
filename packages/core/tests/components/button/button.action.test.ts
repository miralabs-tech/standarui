import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connect } from "../../../src/components/button/button.connect";
import { machine } from "../../../src/components/button/button.machine";
import type {
  ButtonApi,
  ButtonMachineProps,
  ButtonSchema,
} from "../../../src/components/button/button.types";
import type { PlainPropTypes } from "../node-harness";
import { startOnFakePage } from "../node-page";

const announce = vi.hoisted(() => vi.fn());
vi.mock("../../../src/a11y/live-announcer", () => ({ getLiveAnnouncer: () => ({ announce }) }));
vi.mock("../../../src/nav", () => ({
  getInputModality: () => "keyboard",
  isFocusVisibleModality: () => true,
  trackInputModality: () => () => {},
}));

type Api = ButtonApi<PlainPropTypes>;

function start(props: ButtonMachineProps) {
  const harness = startOnFakePage<ButtonSchema, Api>(machine, connect, props);
  return {
    ...harness,
    press: () =>
      harness.service.send({ type: "ROOT.CLICK", originalEvent: {} as unknown as Event }),
    root: () => harness.api().getRootProps(),
    status: () => harness.api().status,
  };
}

function deferred() {
  let resolve: () => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const flush = () => vi.advanceTimersByTimeAsync(0);
const rejections: unknown[] = [];
const collect = (reason: unknown) => void rejections.push(reason);
const nodeProcess = (
  globalThis as unknown as {
    process: {
      listeners(name: string): ((reason: unknown) => void)[];
      on(name: string, listener: (reason: unknown) => void): void;
      off(name: string, listener: (reason: unknown) => void): void;
    };
  }
).process;
let previous: ((reason: unknown) => void)[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  announce.mockClear();
  rejections.length = 0;
  previous = nodeProcess.listeners("unhandledRejection");
  for (const listener of previous) nodeProcess.off("unhandledRejection", listener);
  nodeProcess.on("unhandledRejection", collect);
});

afterEach(() => {
  vi.useRealTimers();
  nodeProcess.off("unhandledRejection", collect);
  for (const listener of previous) nodeProcess.on("unhandledRejection", listener);
});

describe("button action", () => {
  it("calls onPress first, then action, and is done at once for a plain result", () => {
    const calls: string[] = [];
    const button = start({
      onPress: () => void calls.push("press"),
      action: () => void calls.push("action"),
      doneText: "Saved",
    });
    button.press();
    expect(calls).toEqual(["press", "action"]);
    expect(button.status()).toBe("done");
    expect(button.root()["data-done"]).toBe("");
    expect(announce).toHaveBeenCalledWith("Saved", "polite");
    vi.advanceTimersByTime(1499);
    expect(button.status()).toBe("done");
    vi.advanceTimersByTime(1);
    expect(button.status()).toBe("idle");
  });

  it("refuses while pending at once and never shows the indicator for a short action", async () => {
    const work = deferred();
    const action = vi.fn(() => work.promise);
    const button = start({ action, loadingText: "Saving" });
    button.press();
    button.press();
    expect(action).toHaveBeenCalledTimes(1);
    expect(button.status()).toBe("pending");
    expect(button.root()["aria-busy"]).toBe("true");
    expect(button.root()["aria-disabled"]).toBe("true");
    expect(button.root()["data-loading"]).toBeUndefined();
    expect(announce).toHaveBeenCalledWith("Saving", "polite");
    await vi.advanceTimersByTimeAsync(50);
    work.resolve();
    await flush();
    expect(button.status()).toBe("done");
    expect(button.root()["aria-busy"]).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1000);
    expect(button.root()["data-loading"]).toBeUndefined();
  });

  it("holds the indicator its minimum, and done waits for it", async () => {
    const work = deferred();
    const button = start({ action: () => work.promise });
    button.press();
    await vi.advanceTimersByTimeAsync(199);
    expect(button.root()["data-loading"]).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(button.root()["data-loading"]).toBe("");
    work.resolve();
    await flush();
    expect(button.root()["aria-busy"]).toBe("true");
    expect(button.root()["aria-disabled"]).toBe("true");
    expect(button.root()["data-loading"]).toBe("");
    expect(button.status()).toBe("pending");
    await vi.advanceTimersByTimeAsync(399);
    expect(button.status()).toBe("pending");
    await vi.advanceTimersByTimeAsync(1);
    expect(button.root()["data-loading"]).toBeUndefined();
    expect(button.root()["aria-busy"]).toBeUndefined();
    expect(button.root()["aria-disabled"]).toBeUndefined();
    expect(button.status()).toBe("done");
  });

  it("starts again from done, and from the held indicator", async () => {
    const action = vi.fn(() => Promise.resolve());
    const button = start({ action });
    button.press();
    await flush();
    expect(button.status()).toBe("done");
    await vi.advanceTimersByTimeAsync(1000);
    button.press();
    expect(button.status()).toBe("pending");
    await flush();
    await vi.advanceTimersByTimeAsync(1499);
    expect(button.status()).toBe("done");
    expect(action).toHaveBeenCalledTimes(2);
  });

  it("goes back to idle on a rejection and leaves it unhandled", async () => {
    const work = deferred();
    const button = start({ action: () => work.promise, doneText: "Saved" });
    button.press();
    const failure = new Error("nope");
    work.reject(failure);
    await flush();
    vi.useRealTimers();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(button.status()).toBe("idle");
    expect(button.root()["aria-busy"]).toBeUndefined();
    expect(announce).not.toHaveBeenCalledWith("Saved", "polite");
    expect(rejections).toContain(failure);
  });

  it("lets a synchronous throw out and stays idle", () => {
    const button = start({
      action: () => {
        throw new Error("sync");
      },
    });
    expect(() => button.press()).toThrow("sync");
    expect(button.status()).toBe("idle");
  });

  it("ignores a settle after the service stopped", async () => {
    const work = deferred();
    const button = start({ action: () => work.promise, doneText: "Saved" });
    button.press();
    button.service.stop();
    work.resolve();
    await flush();
    expect(announce).not.toHaveBeenCalled();
    expect(button.status()).toBe("idle");
  });

  it("defers the indicator of loading too, and keeps its minimum", () => {
    const button = start({ loading: true });
    expect(button.root()["aria-busy"]).toBe("true");
    expect(button.root()["data-loading"]).toBeUndefined();
    vi.advanceTimersByTime(200);
    expect(button.root()["data-loading"]).toBe("");
    button.setProps({ loading: false });
    expect(button.root()["aria-busy"]).toBe("true");
    expect(button.root()["aria-disabled"]).toBe("true");
    expect(button.root()["data-loading"]).toBe("");
    vi.advanceTimersByTime(400);
    expect(button.root()["data-loading"]).toBeUndefined();
    expect(button.root()["aria-busy"]).toBeUndefined();
    expect(button.root()["aria-disabled"]).toBeUndefined();
    expect(button.status()).toBe("idle");
  });

  it("refuses a press while the indicator is held, and takes the next one", async () => {
    const action = vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, 250)));
    const button = start({ action });
    button.press();
    await vi.advanceTimersByTimeAsync(440);
    expect(button.root()["data-loading"]).toBe("");
    button.press();
    expect(action).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(160);
    expect(button.root()["data-loading"]).toBeUndefined();
    button.press();
    expect(action).toHaveBeenCalledTimes(2);
  });

  it("refuses onPress while the indicator outlives the loading prop", () => {
    const onPress = vi.fn();
    const button = start({ loading: true, onPress });
    vi.advanceTimersByTime(200);
    button.setProps({ loading: false });
    expect(button.root()["data-loading"]).toBe("");
    button.press();
    expect(onPress).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400);
    button.press();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("takes a press as soon as the work ends with loadingMinDuration 0", async () => {
    const action = vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, 250)));
    const button = start({ action, loadingMinDuration: 0 });
    button.press();
    await vi.advanceTimersByTimeAsync(250);
    expect(button.root()["aria-busy"]).toBeUndefined();
    button.press();
    expect(action).toHaveBeenCalledTimes(2);
  });

  it("never shows a loading shorter than the delay", () => {
    const button = start({ loading: false });
    button.setProps({ loading: true });
    vi.advanceTimersByTime(100);
    button.setProps({ loading: false });
    vi.advanceTimersByTime(1000);
    expect(button.root()["data-loading"]).toBeUndefined();
  });

  it("behaves as before with loadingDelay 0", () => {
    const button = start({ loading: false, loadingDelay: 0 });
    button.setProps({ loading: true });
    expect(button.root()["data-loading"]).toBe("");
    button.setProps({ loading: false });
    expect(button.root()["data-loading"]).toBeUndefined();
  });
});
