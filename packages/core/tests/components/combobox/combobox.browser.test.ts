import { afterEach, describe, expect, it, vi } from "vitest";
import { flattenEntries, type OptionEntry } from "../../../src/collection/options";
import { connect } from "../../../src/components/combobox/combobox.connect";
import { machine } from "../../../src/components/combobox/combobox.machine";
import type {
  ComboboxApi,
  ComboboxMachineProps,
  ComboboxSchema,
} from "../../../src/components/combobox/combobox.types";
import { createIntentBus } from "../../../src/nav";
import { type ApplyProps, type DomPropTypes, mountMachine, unmountAll } from "../harness";

type Api = ComboboxApi<DomPropTypes>;

const OPTIONS: readonly OptionEntry[] = [
  { value: "re", label: "Réunion", keywords: ["island"] },
  { value: "xx", label: "Nowhere", disabled: true },
  { value: "ci", label: "Côte d'Ivoire" },
  { value: "new zealand", label: "New Zealand" },
  { value: "jp", label: "Japan" },
];

const MARKUP = `<form>
  <div>
    <input />
    <button></button>
    <input />
    <div>
      <div><div data-list></div></div>
    </div>
  </div>
</form>`;

function render(props: ComboboxMachineProps = {}) {
  return mountMachine<ComboboxSchema, Api>({
    machine,
    connect,
    html: MARKUP,
    id: "c1",
    props: { options: OPTIONS, ...props },
    paint(host: HTMLElement, api: Api, apply: ApplyProps): void {
      const root = host.querySelector("form > div") as HTMLElement;
      const positioner = root.children[3] as HTMLElement;
      const content = positioner.children[0] as HTMLElement;
      const list = content.children[0] as HTMLElement;
      apply(root, api.getRootProps());
      apply(root.children[0] as Element, api.getControlProps());
      apply(root.children[1] as Element, api.getTriggerProps());
      apply(root.children[2] as Element, api.getHiddenInputProps());
      apply(positioner, api.getPositionerProps());
      apply(content, api.getContentProps());
      apply(list, api.getListProps());
      const options = flattenEntries(api.entries);
      while (list.children.length > options.length) list.lastElementChild?.remove();
      while (list.children.length < options.length) list.append(document.createElement("div"));
      options.forEach((option, index) => {
        const node = list.children[index] as HTMLElement;
        apply(node, api.getItemProps({ value: option.value }));
        node.textContent = option.label;
      });
    },
  });
}

type Harness = ReturnType<typeof render>;

const control = (harness: Harness) => harness.part<HTMLInputElement>("control");
const submitted = (harness: Harness) => harness.part<HTMLInputElement>("hidden-input").value;
const active = (harness: Harness) => harness.api().highlightedValue;

function type(harness: Harness, text: string): void {
  const node = control(harness);
  node.focus();
  node.value = text;
  node.dispatchEvent(new Event("input", { bubbles: true }));
}

function press(harness: Harness, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  control(harness).dispatchEvent(event);
  return event;
}

const announced = () =>
  document.querySelector('[data-sui-live-region="polite"]')?.textContent ?? "";

const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

afterEach(async () => {
  unmountAll();
  await tick();
  const region = document.querySelector('[data-sui-live-region="polite"]');
  if (region !== null) region.textContent = "";
});

describe("combobox in a page", () => {
  it("wires the field to the list only while it is open", () => {
    const harness = render();
    const field = control(harness);
    expect(field.getAttribute("role")).toBe("combobox");
    expect(field.getAttribute("aria-expanded")).toBe("false");
    expect(field.hasAttribute("aria-controls")).toBe(false);
    expect(field.hasAttribute("aria-activedescendant")).toBe(false);

    field.focus();
    press(harness, "ArrowDown");
    expect(field.getAttribute("aria-expanded")).toBe("true");
    const list = document.getElementById(field.getAttribute("aria-controls") as string);
    expect(list?.getAttribute("role")).toBe("listbox");
    const named = document.getElementById(field.getAttribute("aria-activedescendant") as string);
    expect(named?.textContent).toBe("Réunion");
    expect(document.activeElement).toBe(field);
  });

  it("gives a value with a space an id without one", () => {
    const harness = render();
    type(harness, "zeal");
    const id = control(harness).getAttribute("aria-activedescendant") as string;
    expect(id).not.toMatch(/\s/);
    expect(document.getElementById(id)?.textContent).toBe("New Zealand");
  });

  it("filters while typing and highlights the first match", () => {
    const onQueryChange = vi.fn();
    const harness = render({ onQueryChange });
    type(harness, "cote");
    expect(harness.api().open).toBe(true);
    expect(harness.api().count).toBe(1);
    expect(active(harness)).toBe("ci");
    expect(onQueryChange).toHaveBeenLastCalledWith({ query: "cote" });
    expect(submitted(harness)).toBe("");
  });

  it("wraps with the arrows and skips a disabled option", () => {
    const harness = render();
    control(harness).focus();
    press(harness, "ArrowDown");
    expect(active(harness)).toBe("re");
    press(harness, "ArrowDown");
    expect(active(harness)).toBe("ci");
    press(harness, "ArrowUp");
    press(harness, "ArrowUp");
    expect(active(harness)).toBe("jp");
    press(harness, "ArrowDown");
    expect(active(harness)).toBe("re");
  });

  it("does not wrap when asked not to, and pages to the ends", () => {
    const harness = render({ loopFocus: false });
    control(harness).focus();
    press(harness, "ArrowDown");
    press(harness, "ArrowUp");
    expect(active(harness)).toBe("re");
    press(harness, "PageDown");
    expect(active(harness)).toBe("jp");
    press(harness, "PageUp");
    expect(active(harness)).toBe("re");
  });

  it("chooses on Enter and prevents it, and leaves a closed Enter to the form", () => {
    const onValueChange = vi.fn();
    const harness = render({ onValueChange });
    type(harness, "jap");
    expect(press(harness, "Enter").defaultPrevented).toBe(true);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ value: "jp" });
    expect(harness.api().open).toBe(false);
    expect(control(harness).value).toBe("Japan");
    expect(submitted(harness)).toBe("jp");
    expect(press(harness, "Enter").defaultPrevented).toBe(false);
  });

  it("keeps Enter from the form while the list is open on no match", () => {
    const harness = render();
    type(harness, "zzz");
    expect(press(harness, "Enter").defaultPrevented).toBe(true);
    expect(harness.api().open).toBe(true);
    expect(control(harness).value).toBe("zzz");
    expect(submitted(harness)).toBe("");
  });

  it("commits an exact label on blur, restores on garbage and empties to null", () => {
    const onValueChange = vi.fn();
    const harness = render({ onValueChange });
    type(harness, "reunion");
    control(harness).blur();
    expect(control(harness).value).toBe("Réunion");
    expect(submitted(harness)).toBe("re");

    type(harness, "reun");
    control(harness).blur();
    expect(control(harness).value).toBe("Réunion");
    expect(harness.api().value).toBe("re");
    expect(onValueChange).toHaveBeenCalledTimes(1);

    type(harness, "");
    control(harness).blur();
    expect(onValueChange).toHaveBeenLastCalledWith({ value: null });
    expect(submitted(harness)).toBe("");
    expect(harness.api().open).toBe(false);
  });

  it("commits the exact label on blur before one that only folds to it", () => {
    const options = [
      { value: "1", label: "Pêcheur" },
      { value: "2", label: "Pécheur" },
    ];
    const harness = render({ options });
    type(harness, "Pécheur");
    control(harness).blur();
    expect(submitted(harness)).toBe("2");

    type(harness, "pecheur");
    control(harness).blur();
    expect(submitted(harness)).toBe("1");
  });

  it("shows everything again when the app reopens it", async () => {
    const onQueryChange = vi.fn();
    const harness = render({ open: false, onQueryChange });
    harness.setProps({ open: true });
    await tick();
    expect(onQueryChange).not.toHaveBeenCalled();

    type(harness, "jap");
    press(harness, "Enter");
    harness.setProps({ open: false });
    await tick();
    expect(harness.api().count).toBe(1);

    harness.setProps({ open: true });
    await tick();
    expect(harness.api().count).toBe(5);
    expect(active(harness)).toBe("jp");
    expect(onQueryChange).toHaveBeenLastCalledWith({ query: "" });
  });

  it("keeps the query and the highlight of a list the person opened", async () => {
    const harness = render({
      open: false,
      onOpenChange: ({ open }) => queueMicrotask(() => harness.setProps({ open })),
    });
    type(harness, "o");
    await tick();
    expect(harness.api().open).toBe(true);
    expect(harness.api().query).toBe("o");
    expect(active(harness)).toBe("re");

    press(harness, "Tab");
    await tick();
    control(harness).value = "";
    control(harness).dispatchEvent(new Event("input", { bubbles: true }));
    await tick();
    harness.api().setOpen(false);
    await tick();
    press(harness, "ArrowUp");
    await tick();
    expect(harness.api().open).toBe(true);
    expect(active(harness)).toBe("jp");
  });

  it("gives null on Enter after emptying rather than the first option", () => {
    const onValueChange = vi.fn();
    const harness = render({ defaultValue: "jp", onValueChange });
    type(harness, "");
    expect(active(harness)).toBeNull();
    press(harness, "Enter");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ value: null });
    expect(control(harness).value).toBe("");
  });

  it("takes a custom text on Enter and on blur, and never highlights on its own", () => {
    const onValueChange = vi.fn();
    const harness = render({ allowCustomValue: true, onValueChange });
    type(harness, "Jap");
    expect(harness.api().count).toBe(1);
    expect(active(harness)).toBeNull();
    press(harness, "Enter");
    expect(onValueChange).toHaveBeenLastCalledWith({ value: "Jap" });
    expect(control(harness).value).toBe("Jap");

    type(harness, "Model X");
    control(harness).blur();
    expect(onValueChange).toHaveBeenLastCalledWith({ value: "Model X" });
    expect(submitted(harness)).toBe("Model X");

    type(harness, "Japan");
    control(harness).blur();
    expect(onValueChange).toHaveBeenLastCalledWith({ value: "jp" });
  });

  it("chooses on Tab only when an option is highlighted", () => {
    const harness = render();
    type(harness, "jap");
    expect(press(harness, "Tab").defaultPrevented).toBe(false);
    expect(submitted(harness)).toBe("jp");
  });

  it("neither highlights nor announces while busy", async () => {
    const harness = render({ busy: true, filter: null });
    type(harness, "j");
    await tick();
    expect(active(harness)).toBeNull();
    expect(announced()).toBe("");
    harness.setProps({ busy: false });
    await tick();
    expect(active(harness)).toBe("re");
    expect(announced()).toBe("5 results");
  });

  it("announces what typing leaves", async () => {
    const harness = render();
    type(harness, "jap");
    await tick();
    expect(announced()).toBe("1 result");
    type(harness, "zzz");
    await tick();
    expect(announced()).toBe("No results");
  });

  it("takes a filter of the app's, or none at all", () => {
    const starts = render({
      filter: (option, query) => option.label.startsWith(query),
    });
    type(starts, "Ne");
    expect(starts.api().count).toBe(1);
    type(starts, "ealand");
    expect(starts.api().count).toBe(0);
    unmountAll();

    const none = render({ filter: null });
    type(none, "zzz");
    expect(none.api().count).toBe(5);
  });

  it("shows a value no option carries, and keeps a chosen label after they change", () => {
    const harness = render({ defaultValue: "fr", valueLabel: "France" });
    expect(control(harness).value).toBe("France");
    type(harness, "jap");
    press(harness, "Enter");
    harness.setProps({ options: [] });
    expect(control(harness).value).toBe("Japan");
  });

  it("keeps a controlled value that refuses a change", () => {
    const onValueChange = vi.fn();
    const harness = render({ value: "re", onValueChange });
    type(harness, "jap");
    press(harness, "Enter");
    expect(onValueChange).toHaveBeenCalledWith({ value: "jp" });
    expect(control(harness).value).toBe("Réunion");
    expect(submitted(harness)).toBe("re");
  });

  it("goes back to where it started on a form reset", () => {
    const harness = render({ defaultValue: "re", name: "country" });
    type(harness, "jap");
    press(harness, "Enter");
    type(harness, "co");
    (harness.host.querySelector("form") as HTMLFormElement).reset();
    expect(control(harness).value).toBe("Réunion");
    expect(submitted(harness)).toBe("re");
  });

  it.each([{ readOnly: true }, { disabled: true }])("changes nothing with %o", (props) => {
    const harness = render({ defaultValue: "jp", ...props });
    press(harness, "ArrowDown");
    control(harness).click();
    harness.part("trigger").click();
    expect(harness.api().open).toBe(false);
    expect(harness.part<HTMLButtonElement>("trigger").disabled).toBe(true);
    expect(control(harness).value).toBe("Japan");
  });

  it("is driven by a gamepad, and leaves up and down alone while closed", () => {
    const intents = createIntentBus();
    const harness = render({ intents });
    control(harness).focus();
    const pad = (intent: "select" | "back" | "moveDown" | "moveUp") =>
      intents.dispatch({ intent, source: "gamepad" });

    expect(pad("moveDown").consumed).toBe(false);
    expect(pad("moveUp").consumed).toBe(false);
    expect(harness.api().open).toBe(false);

    pad("select");
    expect(harness.api().open).toBe(true);
    expect(active(harness)).toBe("re");
    pad("moveDown");
    expect(active(harness)).toBe("ci");
    pad("moveUp");
    pad("moveDown");
    pad("select");
    expect(harness.api().value).toBe("ci");
    expect(harness.api().open).toBe(false);

    pad("select");
    pad("back");
    expect(harness.api().open).toBe(false);
    expect(harness.api().value).toBe("ci");
  });
});
