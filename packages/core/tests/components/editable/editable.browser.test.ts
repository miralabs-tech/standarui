import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connect } from "../../../src/components/editable/editable.connect";
import { machine } from "../../../src/components/editable/editable.machine";
import type {
  EditableApi,
  EditableMachineProps,
  EditableSchema,
} from "../../../src/components/editable/editable.types";
import { createIntentBus } from "../../../src/nav";
import { type ApplyProps, type DomPropTypes, mountMachine, unmountAll } from "../harness";

type Api = EditableApi<DomPropTypes>;

const FULL = `<div><button></button><span></span><input /></div>`;
const WITHOUT_TRIGGER = `<div><span></span><input /></div>`;

function render(props: EditableMachineProps = {}, html = FULL) {
  return mountMachine<EditableSchema, Api>({
    machine,
    connect,
    html,
    id: "e1",
    props: { label: "Group name", defaultValue: "Work", ...props },
    paint(host: HTMLElement, api: Api, apply: ApplyProps): void {
      const root = host.firstElementChild as HTMLElement;
      apply(root, api.getRootProps());
      for (const node of root.children) {
        if (node.tagName === "BUTTON") {
          apply(node, api.getTriggerProps());
          node.textContent = api.text;
        } else if (node.tagName === "SPAN") {
          apply(node, api.getTextProps());
          node.textContent = api.text;
        } else {
          apply(node, api.getControlProps());
        }
      }
    },
  });
}

type Harness = ReturnType<typeof render>;

const control = (harness: Harness) => harness.part<HTMLInputElement>("control");
const trigger = (harness: Harness) => harness.part<HTMLButtonElement>("trigger");

function key(node: HTMLElement, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  node.dispatchEvent(event);
  return event;
}

function type(harness: Harness, text: string): void {
  const node = control(harness);
  node.value = text;
  node.dispatchEvent(new Event("input", { bubbles: true }));
}

function outside(): HTMLButtonElement {
  const button = document.createElement("button");
  button.textContent = "outside";
  document.body.append(button);
  added.push(button);
  return button;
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

const flush = () => new Promise<void>((done) => setTimeout(done, 0));
const added: HTMLElement[] = [];
const reasons: unknown[] = [];
const onRejection = (event: PromiseRejectionEvent) => {
  event.preventDefault();
  reasons.push(event.reason);
};

beforeEach(() => {
  reasons.length = 0;
  window.addEventListener("unhandledrejection", onRejection);
});

afterEach(() => {
  unmountAll();
  for (const node of added.splice(0)) node.remove();
  window.removeEventListener("unhandledrejection", onRejection);
});

describe("editable", () => {
  it("opens from the trigger, with the focus and the text selected", () => {
    const onEditingChange = vi.fn();
    const harness = render({ onEditingChange });

    trigger(harness).focus();
    trigger(harness).click();

    const node = control(harness);
    expect(document.activeElement).toBe(node);
    expect(node.hidden).toBe(false);
    expect([node.selectionStart, node.selectionEnd]).toEqual([0, 4]);
    expect(trigger(harness).hidden).toBe(true);
    expect(onEditingChange).toHaveBeenCalledExactlyOnceWith({ editing: true });
  });

  it("opens from `api.setEditing` and from the `editing` prop", () => {
    const first = render();
    first.api().setEditing(true);
    expect(document.activeElement).toBe(control(first));
    first.api().setEditing(false);
    expect(first.api().editing).toBe(false);
    unmountAll();

    const second = render({ editing: false });
    second.setProps({ editing: true });
    expect(document.activeElement).toBe(control(second));
  });

  it("commits the trimmed text on Enter and returns to the trigger", () => {
    const onCommit = vi.fn();
    const onEditingChange = vi.fn();
    const harness = render({ onCommit, onEditingChange });
    trigger(harness).click();
    type(harness, "  Home  ");

    const enter = key(control(harness), { key: "Enter" });

    expect(enter.defaultPrevented).toBe(true);
    expect(onCommit).toHaveBeenCalledExactlyOnceWith({ value: "Home" });
    expect(onEditingChange).toHaveBeenLastCalledWith({ editing: false });
    expect(harness.api().value).toBe("Home");
    expect(harness.api().editing).toBe(false);
    expect(document.activeElement).toBe(trigger(harness));
  });

  it("closes without a commit on an empty or unchanged text", () => {
    const onCommit = vi.fn();
    const harness = render({ onCommit });
    for (const text of ["   ", "", "Work", "  Work "]) {
      trigger(harness).click();
      type(harness, text);
      key(control(harness), { key: "Enter" });
      expect(harness.api().editing).toBe(false);
      expect(harness.api().value).toBe("Work");
    }
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("cancels on Escape, and forgets what was typed", () => {
    const onCommit = vi.fn();
    const harness = render({ onCommit });
    trigger(harness).click();
    type(harness, "Home");

    const pressed = key(control(harness), { key: "Escape" });

    expect(pressed.defaultPrevented).toBe(true);
    expect(onCommit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger(harness));
    trigger(harness).click();
    expect(control(harness).value).toBe("Work");
  });

  it("leaves a composing Enter or Escape alone, and ignores a held Enter", () => {
    const onCommit = vi.fn();
    const harness = render({ onCommit });
    trigger(harness).click();
    type(harness, "Home");

    expect(key(control(harness), { key: "Enter", isComposing: true }).defaultPrevented).toBe(false);
    expect(key(control(harness), { key: "Escape", isComposing: true }).defaultPrevented).toBe(
      false,
    );
    expect(key(control(harness), { key: "Enter", repeat: true }).defaultPrevented).toBe(true);
    expect(onCommit).not.toHaveBeenCalled();
    expect(harness.api().editing).toBe(true);
  });

  it("does not reopen from the Enter still held on the trigger", () => {
    const harness = render();
    expect(key(trigger(harness), { key: "Enter", repeat: true }).defaultPrevented).toBe(true);
    expect(key(trigger(harness), { key: "Enter" }).defaultPrevented).toBe(false);
  });

  it("commits when the person leaves, and does not move the focus", () => {
    const onCommit = vi.fn();
    const other = outside();
    const harness = render({ onCommit });
    trigger(harness).click();
    type(harness, "Home");

    other.focus();

    expect(onCommit).toHaveBeenCalledExactlyOnceWith({ value: "Home" });
    expect(harness.api().editing).toBe(false);
    expect(document.activeElement).toBe(other);
  });

  it("stays open when only the window lost the focus", () => {
    const onCommit = vi.fn();
    const harness = render({ onCommit });
    trigger(harness).click();
    type(harness, "Home");

    control(harness).dispatchEvent(new FocusEvent("blur"));

    expect(onCommit).not.toHaveBeenCalled();
    expect(harness.api().editing).toBe(true);
  });

  it("returns to what had the focus when there is no trigger", () => {
    const opener = outside();
    const harness = render({}, WITHOUT_TRIGGER);
    for (const last of ["Enter", "Escape"]) {
      opener.focus();
      harness.api().setEditing(true);
      expect(document.activeElement).toBe(control(harness));

      key(control(harness), { key: last });

      expect(document.activeElement).toBe(opener);
    }
  });

  it("waits for a promised commit, read-only and busy, and ignores Enter and Escape", async () => {
    const work = deferred();
    const onCommit = vi.fn(() => work.promise);
    const harness = render({ onCommit });
    trigger(harness).click();
    type(harness, "Home");
    key(control(harness), { key: "Enter" });

    const node = control(harness);
    expect(node.readOnly).toBe(true);
    expect(node.getAttribute("aria-busy")).toBe("true");
    expect(harness.part("root").getAttribute("data-saving")).toBe("");
    expect(harness.api().saving).toBe(true);
    expect(harness.api().value).toBe("Work");
    expect(key(node, { key: "Enter" }).defaultPrevented).toBe(true);
    expect(key(node, { key: "Escape" }).defaultPrevented).toBe(true);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(harness.api().editing).toBe(true);

    work.resolve();
    await flush();

    expect(harness.api().editing).toBe(false);
    expect(harness.api().value).toBe("Home");
    expect(harness.part("root").hasAttribute("data-saving")).toBe(false);
    expect(document.activeElement).toBe(trigger(harness));
  });

  it("closes without touching the focus when the person left during the save", async () => {
    const work = deferred();
    const other = outside();
    const onCommit = vi.fn(() => work.promise);
    const harness = render({ onCommit });
    trigger(harness).click();
    type(harness, "Home");
    other.focus();
    control(harness).dispatchEvent(new FocusEvent("blur"));
    expect(onCommit).toHaveBeenCalledTimes(1);

    work.resolve();
    await flush();

    expect(harness.api().editing).toBe(false);
    expect(document.activeElement).toBe(other);
  });

  it("stays open with the typed text on a rejection, and leaves it unhandled", async () => {
    const work = deferred();
    const harness = render({ onCommit: () => work.promise });
    trigger(harness).click();
    type(harness, "Home");
    key(control(harness), { key: "Enter" });
    const failure = new Error("name taken");

    work.reject(failure);
    await vi.waitFor(() => expect(reasons).toContain(failure));

    const node = control(harness);
    expect(harness.api().editing).toBe(true);
    expect(node.value).toBe("Home");
    expect(node.readOnly).toBe(false);
    expect(node.hasAttribute("aria-busy")).toBe(false);
    expect(harness.api().value).toBe("Work");
    key(node, { key: "Escape" });
    expect(harness.api().editing).toBe(false);
  });

  it("stays open when the commit throws", () => {
    const failure = new Error("refused");
    const harness = render({
      onCommit: () => {
        throw failure;
      },
    });
    trigger(harness).click();
    type(harness, "Home");
    const onKeyDown = harness.api().getControlProps()["onKeyDown"] as (event: object) => void;

    expect(() =>
      onKeyDown({ key: "Enter", currentTarget: control(harness), preventDefault() {} }),
    ).toThrow(failure);

    expect(harness.api().editing).toBe(true);
    expect(harness.api().saving).toBe(false);
    expect(control(harness).value).toBe("Home");
    expect(harness.api().value).toBe("Work");
    key(control(harness), { key: "Escape" });
  });

  it("leaves a controlled value to the app", () => {
    const onCommit = vi.fn();
    const harness = render({ value: "Work", onCommit });
    trigger(harness).click();
    type(harness, "Home");
    key(control(harness), { key: "Enter" });

    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(harness.api().value).toBe("Work");
    expect(harness.api().editing).toBe(false);
  });

  it("cancels when it becomes disabled or read-only while editing", () => {
    for (const locked of [{ disabled: true }, { readOnly: true }]) {
      const onCommit = vi.fn();
      const onEditingChange = vi.fn();
      const harness = render({ onCommit, onEditingChange });
      trigger(harness).click();
      type(harness, "Home");

      harness.setProps(locked);

      expect(harness.api().editing).toBe(false);
      expect(onEditingChange).toHaveBeenLastCalledWith({ editing: false });
      expect(onCommit).not.toHaveBeenCalled();
      expect(harness.api().value).toBe("Work");
      unmountAll();
    }
  });

  it("does not open while read-only, from the trigger or the api", () => {
    const harness = render({ readOnly: true });
    expect(trigger(harness).disabled).toBe(false);
    trigger(harness).click();
    harness.api().setEditing(true);
    expect(harness.api().editing).toBe(false);
  });

  it("commits on a pad's A and cancels on its B, and leaves the keyboard alone", () => {
    const intents = createIntentBus();
    const under: string[] = [];
    intents.pushScope((event) => {
      under.push(event.intent);
      return false;
    });
    const onCommit = vi.fn();
    const harness = render({ intents, onCommit });

    trigger(harness).click();
    type(harness, "Home");
    expect(intents.dispatch({ intent: "select", source: "keyboard" }).consumed).toBe(false);
    expect(intents.dispatch({ intent: "back", source: "keyboard" }).consumed).toBe(false);
    expect(under).toEqual([]);
    expect(harness.api().editing).toBe(true);

    expect(intents.dispatch({ intent: "select", source: "gamepad" }).consumed).toBe(true);
    expect(onCommit).toHaveBeenCalledExactlyOnceWith({ value: "Home" });

    trigger(harness).click();
    type(harness, "Other");
    expect(intents.dispatch({ intent: "back", source: "gamepad" }).consumed).toBe(true);
    expect(harness.api().editing).toBe(false);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(under).toEqual([]);
    expect(intents.depth()).toBe(1);
  });
});
