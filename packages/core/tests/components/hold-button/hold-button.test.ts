import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connect } from "../../../src/components/hold-button/hold-button.connect";
import { machine } from "../../../src/components/hold-button/hold-button.machine";
import type {
  HoldButtonApi,
  HoldButtonMachineProps,
  HoldButtonSchema,
} from "../../../src/components/hold-button/hold-button.types";
import type { PlainPropTypes } from "../node-harness";
import { startOnFakePage } from "../node-page";

const announce = vi.hoisted(() => vi.fn());
vi.mock("../../../src/a11y/live-announcer", () => ({ getLiveAnnouncer: () => ({ announce }) }));
vi.mock("../../../src/nav", () => ({
  getInputModality: () => "keyboard",
  isFocusVisibleModality: () => true,
  trackInputModality: () => () => {},
}));

type Api = HoldButtonApi<PlainPropTypes>;

function start(props: HoldButtonMachineProps = {}) {
  const onConfirm = vi.fn();
  const harness = startOnFakePage<HoldButtonSchema, Api>(machine, connect, {
    onConfirm,
    confirmAgainText: "Press again",
    ...props,
  });
  const key = (name: "onKeyDown" | "onKeyUp", value: string, repeat = false) =>
    (harness.api().getRootProps()[name] as (event: KeyboardEvent) => void)({
      key: value,
      repeat,
      defaultPrevented: false,
      preventDefault() {},
    } as unknown as KeyboardEvent);
  return {
    ...harness,
    onConfirm,
    down: (value = "Enter", repeat = false) => key("onKeyDown", value, repeat),
    up: (value = "Enter") => key("onKeyUp", value),
    click: (detail = 0) =>
      (harness.api().getRootProps().onClick as (event: MouseEvent) => void)({
        detail,
      } as MouseEvent),
    state: () => harness.api().state,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  announce.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("hold button", () => {
  it("confirms once at the duration, while still held", () => {
    const button = start();
    button.down();
    expect(button.state()).toBe("holding");
    vi.advanceTimersByTime(1000);
    button.down("Enter", true);
    vi.advanceTimersByTime(999);
    expect(button.onConfirm).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(button.onConfirm).toHaveBeenCalledTimes(1);
    expect(button.state()).toBe("confirmed");
    button.down("Enter", true);
    vi.advanceTimersByTime(600);
    expect(button.state()).toBe("idle");
    button.down("Enter", true);
    button.up();
    expect(button.state()).toBe("idle");
    expect(button.onConfirm).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["release", (button: ReturnType<typeof start>) => button.up(" ")],
    ["escape", (button: ReturnType<typeof start>) => button.down("Escape")],
    ["blur", (button: ReturnType<typeof start>) => button.service.send({ type: "ROOT.BLUR" })],
    ["disabled", (button: ReturnType<typeof start>) => button.setProps({ disabled: true })],
  ])("cancels on %s", (_name, cancel) => {
    const button = start();
    button.down(" ");
    vi.advanceTimersByTime(1500);
    cancel(button);
    expect(button.state()).toBe("idle");
    vi.advanceTimersByTime(5000);
    expect(button.onConfirm).not.toHaveBeenCalled();
  });

  it("is not cancelled by the pointer while a key holds it", () => {
    const button = start();
    button.down();
    button.service.send({ type: "HOLD.CANCEL", source: "pointer" });
    expect(button.state()).toBe("holding");
  });

  it("arms on a click that cannot be held, and confirms on the second", () => {
    const button = start();
    button.click();
    expect(button.state()).toBe("armed");
    expect(announce).toHaveBeenCalledWith("Press again", "polite");
    vi.advanceTimersByTime(4999);
    button.click();
    expect(button.state()).toBe("confirmed");
    expect(button.onConfirm).toHaveBeenCalledTimes(1);
  });

  it("disarms after armedDuration", () => {
    const button = start();
    button.click();
    vi.advanceTimersByTime(5000);
    expect(button.state()).toBe("idle");
    expect(button.onConfirm).not.toHaveBeenCalled();
  });

  it("never arms from the click that ends a short pointer press", () => {
    const button = start();
    button.service.refs.set("pointerDown", true);
    button.service.send({ type: "HOLD.START", source: "pointer" });
    button.service.send({ type: "HOLD.CANCEL", source: "pointer" });
    button.click(1);
    expect(button.state()).toBe("idle");
  });

  it("refuses everything while disabled", () => {
    const button = start({ disabled: true });
    button.down();
    button.click();
    expect(button.state()).toBe("idle");
    expect(button.api().getRootProps().disabled).toBe(true);
  });

  it("is always type=button and names its parts", () => {
    const button = start();
    expect(button.api().getRootProps().type).toBe("button");
    expect(button.api().getGaugeProps()["aria-hidden"]).toBe("true");
    expect(button.api().getLabelProps()["data-part"]).toBe("hold-button:label");
  });
});
