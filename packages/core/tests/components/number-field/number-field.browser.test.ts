import { afterEach, describe, expect, it, vi } from "vitest";
import { connect } from "../../../src/components/number-field/number-field.connect";
import { machine } from "../../../src/components/number-field/number-field.machine";
import type {
  NumberFieldApi,
  NumberFieldMachineProps,
  NumberFieldSchema,
} from "../../../src/components/number-field/number-field.types";
import { createIntentBus } from "../../../src/nav";
import { type ApplyProps, type DomPropTypes, mountMachine, unmountAll } from "../harness";

type Api = NumberFieldApi<DomPropTypes>;

function render(props: NumberFieldMachineProps = {}) {
  return mountMachine<NumberFieldSchema, Api>({
    machine,
    connect,
    html: `<form><div><input /><button></button><button></button><input /></div></form>`,
    id: "n1",
    props,
    paint(host: HTMLElement, api: Api, apply: ApplyProps): void {
      const root = host.querySelector("form > div") as HTMLElement;
      apply(root, api.getRootProps());
      apply(root.children[0] as Element, api.getControlProps());
      apply(root.children[1] as Element, api.getIncrementTriggerProps());
      apply(root.children[2] as Element, api.getDecrementTriggerProps());
      apply(root.children[3] as Element, api.getHiddenInputProps());
    },
  });
}

type Harness = ReturnType<typeof render>;

const control = (harness: Harness) => harness.part<HTMLInputElement>("control");
const submitted = (harness: Harness) => harness.part<HTMLInputElement>("hidden-input").value;

function type(harness: Harness, text: string): void {
  const node = control(harness);
  node.focus();
  node.value = text;
  node.dispatchEvent(new Event("input", { bubbles: true }));
}

function press(harness: Harness, key: string): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  control(harness).dispatchEvent(event);
  return event;
}

afterEach(() => {
  unmountAll();
});

describe("number-field in a page", () => {
  it("leaves the text alone while typing and commits it on blur", () => {
    const onValueChange = vi.fn();
    const harness = render({ defaultValue: 1, onValueChange });
    type(harness, "1234.50");

    expect(control(harness).value).toBe("1234.50");
    expect(submitted(harness)).toBe("1");
    expect(onValueChange).not.toHaveBeenCalled();

    control(harness).blur();
    expect(control(harness).value).toBe("1,234.5");
    expect(submitted(harness)).toBe("1234.5");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith({ value: 1234.5 });
  });

  it("commits on Enter without preventing it, rounded to the format and clamped", () => {
    const harness = render({ max: 100, formatOptions: { maximumFractionDigits: 1 } });
    type(harness, "12.34");
    expect(press(harness, "Enter").defaultPrevented).toBe(false);
    expect(submitted(harness)).toBe("12.3");

    type(harness, "500");
    press(harness, "Enter");
    expect(control(harness).value).toBe("100");
    expect(control(harness).getAttribute("aria-valuenow")).toBe("100");
  });

  it("puts the last value back on garbage, and reports an empty field", () => {
    const onValueChange = vi.fn();
    const harness = render({ defaultValue: 7, onValueChange });
    type(harness, "abc");
    control(harness).blur();
    expect(control(harness).value).toBe("7");
    expect(onValueChange).not.toHaveBeenCalled();

    type(harness, "");
    control(harness).blur();
    expect(onValueChange).toHaveBeenCalledWith({ value: null });
    expect(control(harness).hasAttribute("aria-valuenow")).toBe(false);
    expect(submitted(harness)).toBe("");
  });

  it("claims Escape only while the draft differs", () => {
    const harness = render({ defaultValue: 7 });
    control(harness).focus();
    expect(press(harness, "Escape").defaultPrevented).toBe(false);
    type(harness, "7");
    expect(press(harness, "Escape").defaultPrevented).toBe(false);
    type(harness, "70");
    expect(press(harness, "Escape").defaultPrevented).toBe(true);
    expect(control(harness).value).toBe("7");
  });

  it("steps with the arrows and pages, after committing the draft", () => {
    const onValueChange = vi.fn();
    const harness = render({ defaultValue: 0, max: 50, onValueChange });
    type(harness, "7");
    press(harness, "ArrowUp");
    expect(control(harness).value).toBe("8");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    press(harness, "PageUp");
    expect(control(harness).value).toBe("10");
    press(harness, "ArrowDown");
    expect(control(harness).value).toBe("9");
    press(harness, "PageDown");
    expect(control(harness).value).toBe("0");
    expect(press(harness, "Home").defaultPrevented).toBe(false);
    expect(press(harness, "End").defaultPrevented).toBe(false);
  });

  it("marks a bound and does nothing there", () => {
    const harness = render({ defaultValue: 3, min: 0, max: 3 });
    const increment = harness.part<HTMLButtonElement>("increment-trigger");
    expect(increment.hasAttribute("data-at-limit")).toBe(true);
    increment.click();
    expect(submitted(harness)).toBe("3");
    harness.part("decrement-trigger").click();
    expect(submitted(harness)).toBe("2");
    expect(increment.hasAttribute("data-at-limit")).toBe(false);
  });

  it("keeps showing a controlled value that refuses a change", () => {
    const onValueChange = vi.fn();
    const harness = render({ value: 5, onValueChange });
    type(harness, "9");
    control(harness).blur();
    expect(onValueChange).toHaveBeenCalledWith({ value: 9 });
    expect(control(harness).value).toBe("5");
  });

  it("ignores the wheel", () => {
    const harness = render({ defaultValue: 5 });
    control(harness).focus();
    const wheel = new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true });
    control(harness).dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(false);
    expect(control(harness).value).toBe("5");
  });

  it.each([{ readOnly: true }, { disabled: true }])("changes nothing with %o", (props) => {
    const harness = render({ defaultValue: 5, ...props });
    press(harness, "ArrowUp");
    harness.part("increment-trigger").click();
    expect(harness.part<HTMLButtonElement>("increment-trigger").disabled).toBe(true);
    expect(control(harness).value).toBe("5");
    control(harness).focus();
    expect(document.activeElement === control(harness)).toBe(!("disabled" in props));
  });

  it("asks for the keyboard the range allows", () => {
    const mode = (props: NumberFieldMachineProps) => {
      const harness = render(props);
      const result = control(harness).getAttribute("inputmode");
      unmountAll();
      return result;
    };
    expect(mode({})).toBeNull();
    expect(mode({ min: -5 })).toBeNull();
    expect(mode({ min: 0 })).toBe("decimal");
    expect(mode({ min: 0, formatOptions: { maximumFractionDigits: 0 } })).toBe("numeric");
  });

  it("goes back to where it started on a form reset", async () => {
    const harness = render({ defaultValue: 5, name: "n" });
    type(harness, "8");
    control(harness).blur();
    type(harness, "9");
    (harness.host.querySelector("form") as HTMLFormElement).reset();

    expect(control(harness).value).toBe("5");
    expect(submitted(harness)).toBe("5");
  });

  it("takes hold on A, commits on A and rewinds on B", () => {
    const intents = createIntentBus();
    const harness = render({ defaultValue: 5, intents });
    const root = harness.part("root");
    control(harness).focus();

    intents.dispatch({ intent: "select", source: "keyboard" });
    expect(root.hasAttribute("data-engaged")).toBe(false);

    intents.dispatch({ intent: "select", source: "gamepad" });
    expect(root.hasAttribute("data-engaged")).toBe(true);
    intents.dispatch({ intent: "moveUp", source: "gamepad" });
    intents.dispatch({ intent: "select", source: "gamepad" });
    expect(root.hasAttribute("data-engaged")).toBe(false);
    expect(submitted(harness)).toBe("6");

    intents.dispatch({ intent: "select", source: "gamepad" });
    intents.dispatch({ intent: "moveDown", source: "gamepad" });
    intents.dispatch({ intent: "moveDown", source: "gamepad" });
    expect(submitted(harness)).toBe("4");
    intents.dispatch({ intent: "back", source: "gamepad" });
    expect(root.hasAttribute("data-engaged")).toBe(false);
    expect(submitted(harness)).toBe("6");
  });
});
