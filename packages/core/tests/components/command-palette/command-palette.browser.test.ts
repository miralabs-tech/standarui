import { afterEach, describe, expect, it, vi } from "vitest";
import { flattenEntries, type OptionEntry } from "../../../src/collection/options";
import { connect } from "../../../src/components/command-palette/command-palette.connect";
import { machine } from "../../../src/components/command-palette/command-palette.machine";
import type {
  CommandPaletteApi,
  CommandPaletteMachineProps,
  CommandPaletteOption,
  CommandPaletteSchema,
} from "../../../src/components/command-palette/command-palette.types";
import { createIntentBus } from "../../../src/nav";
import { type ApplyProps, type DomPropTypes, mountMachine, unmountAll } from "../harness";

type Api = CommandPaletteApi<DomPropTypes>;

const OPTIONS: readonly OptionEntry<CommandPaletteOption>[] = [
  { value: "re", label: "Réunion", keywords: ["island"], secondaryLabel: "Show on a map" },
  { value: "xx", label: "Nowhere", disabled: true, secondaryLabel: "Never" },
  { value: "ci", label: "Côte d'Ivoire" },
  { value: "new zealand", label: "New Zealand" },
  { value: "jp", label: "Japan", secondaryLabel: "Show in folder" },
];

const MARKUP = `<div>
  <input />
  <div></div>
</div>`;

function render(props: CommandPaletteMachineProps = {}, html = MARKUP) {
  return mountMachine<CommandPaletteSchema, Api>({
    machine,
    connect,
    html,
    id: "p1",
    props: { options: OPTIONS, ...props },
    paint(host: HTMLElement, api: Api, apply: ApplyProps): void {
      const content = host.firstElementChild as HTMLElement;
      const list = content.children[1] as HTMLElement;
      apply(content, api.getContentProps());
      apply(content.children[0] as Element, api.getControlProps());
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
const list = (harness: Harness) => harness.part("list");
const active = (harness: Harness) => harness.api().highlightedOption?.value ?? null;

const item = (harness: Harness, value: string) =>
  harness.host.querySelector(`[data-value="${value}"]`) as HTMLElement;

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

function click(node: HTMLElement, init: MouseEventInit = {}): void {
  node.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...init }));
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

describe("command palette in a page", () => {
  it("highlights the first option at mount and keeps the focus in the field", () => {
    const harness = render();
    const field = control(harness);
    field.focus();
    const named = document.getElementById(field.getAttribute("aria-activedescendant") as string);
    expect(named?.textContent).toBe("Réunion");
    expect(named?.getAttribute("aria-selected")).toBe("true");
    expect(named?.hasAttribute("data-highlighted")).toBe(true);
    expect(field.getAttribute("aria-controls")).toBe(list(harness).id);
    expect(document.activeElement).toBe(field);
  });

  it("filters while typing and returns the highlight to the first match", () => {
    const onQueryChange = vi.fn();
    const harness = render({ onQueryChange });
    control(harness).focus();
    press(harness, "ArrowDown");
    expect(active(harness)).toBe("ci");

    type(harness, "cote");
    expect(harness.api().count).toBe(1);
    expect(active(harness)).toBe("ci");
    expect(onQueryChange).toHaveBeenLastCalledWith({ query: "cote" });

    type(harness, "island");
    expect(active(harness)).toBe("re");
    type(harness, "");
    press(harness, "ArrowDown");
    type(harness, "a");
    expect(active(harness)).toBe(flattenEntries(harness.api().entries)[0]?.value);
  });

  it("wraps with the arrows, skips a disabled option and pages to the ends", () => {
    const harness = render();
    control(harness).focus();
    expect(press(harness, "ArrowDown").defaultPrevented).toBe(true);
    expect(active(harness)).toBe("ci");
    press(harness, "ArrowUp");
    press(harness, "ArrowUp");
    expect(active(harness)).toBe("jp");
    press(harness, "ArrowDown");
    expect(active(harness)).toBe("re");
    press(harness, "PageDown");
    expect(active(harness)).toBe("jp");
    press(harness, "PageUp");
    expect(active(harness)).toBe("re");
  });

  it("does not wrap when asked not to", () => {
    const harness = render({ loopFocus: false });
    control(harness).focus();
    press(harness, "ArrowUp");
    expect(active(harness)).toBe("re");
    press(harness, "PageDown");
    press(harness, "ArrowDown");
    expect(active(harness)).toBe("jp");
  });

  it("runs once on Enter, and neither on a repeat, a composition nor no match", () => {
    const onSelect = vi.fn();
    const harness = render({ onSelect });
    control(harness).focus();
    expect(press(harness, "Enter").defaultPrevented).toBe(true);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({ value: "re" });
    press(harness, "Enter", { repeat: true });
    press(harness, "Enter", { isComposing: true });
    expect(onSelect).toHaveBeenCalledTimes(1);

    type(harness, "zzz");
    expect(press(harness, "Enter").defaultPrevented).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("runs a second action only where an option has one", () => {
    const onSelect = vi.fn();
    const onSecondarySelect = vi.fn();
    const harness = render({ onSelect, onSecondarySelect });
    control(harness).focus();
    press(harness, "Enter", { altKey: true });
    expect(onSecondarySelect).toHaveBeenCalledExactlyOnceWith({ value: "re" });
    click(item(harness, "jp"), { altKey: true });
    expect(onSecondarySelect).toHaveBeenLastCalledWith({ value: "jp" });
    expect(onSelect).not.toHaveBeenCalled();

    press(harness, "ArrowDown");
    expect(active(harness)).toBe("ci");
    press(harness, "Enter", { altKey: true });
    click(item(harness, "ci"), { altKey: true });
    expect(onSelect).not.toHaveBeenCalled();
    expect(onSecondarySelect).toHaveBeenCalledTimes(2);

    click(item(harness, "ci"));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({ value: "ci" });

    click(item(harness, "xx"));
    click(item(harness, "xx"), { altKey: true });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSecondarySelect).toHaveBeenCalledTimes(2);
  });

  it("describes an option by its second action", () => {
    const harness = render();
    expect(item(harness, "jp").getAttribute("aria-description")).toBe("Show in folder");
    expect(item(harness, "ci").hasAttribute("aria-description")).toBe(false);
  });

  it("highlights, runs and announces nothing while an unfiltered search is busy", async () => {
    const onSelect = vi.fn();
    const harness = render({ busy: true, filter: null, onSelect });
    type(harness, "j");
    await tick();
    expect(active(harness)).toBeNull();
    expect(control(harness).hasAttribute("aria-activedescendant")).toBe(false);
    press(harness, "Enter");
    expect(onSelect).not.toHaveBeenCalled();
    expect(announced()).toBe("");

    press(harness, "ArrowDown");
    expect(active(harness)).toBe("re");
  });

  it("keeps the first match ready while the built-in filter is busy", () => {
    const onSelect = vi.fn();
    const harness = render({ busy: true, onSelect });
    type(harness, "jap");
    expect(active(harness)).toBe("jp");
    press(harness, "Enter");
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({ value: "jp" });
  });

  it("keeps an option chosen with the arrows when more are appended", () => {
    const harness = render();
    control(harness).focus();
    press(harness, "ArrowDown");
    harness.setProps({ options: [...OPTIONS, { value: "vn", label: "Viêt Nam" }] });
    expect(active(harness)).toBe("ci");
    expect(harness.api().count).toBe(6);
  });

  it("announces what typing leaves, and nothing at mount nor on an emptied field", async () => {
    const harness = render();
    await tick();
    expect(announced()).toBe("");
    type(harness, "jap");
    await tick();
    expect(announced()).toBe("1 result");
    type(harness, "zzz");
    await tick();
    expect(announced()).toBe("No results");
    const region = document.querySelector('[data-sui-live-region="polite"]') as HTMLElement;
    region.textContent = "";
    type(harness, "");
    await tick();
    expect(announced()).toBe("");
  });

  it("hides an empty list, unless it is still loading", () => {
    const harness = render({ options: [] });
    expect(list(harness).hidden).toBe(true);
    expect(control(harness).getAttribute("aria-expanded")).toBe("false");
    expect(control(harness).hasAttribute("aria-activedescendant")).toBe(false);
    harness.setProps({ busy: true });
    expect(list(harness).hidden).toBe(false);
    expect(list(harness).getAttribute("aria-busy")).toBe("true");
    expect(control(harness).getAttribute("aria-expanded")).toBe("true");
  });

  it("filters from the default query", () => {
    const harness = render({ defaultQuery: "jap" });
    expect(control(harness).value).toBe("jap");
    expect(harness.api().count).toBe(1);
    expect(active(harness)).toBe("jp");
  });

  it("is driven by a gamepad", () => {
    const intents = createIntentBus();
    const onSelect = vi.fn();
    const onSecondarySelect = vi.fn();
    const harness = render({ intents, onSelect, onSecondarySelect });
    const pad = (
      intent: "select" | "secondary" | "back" | "moveDown" | "moveUp" | "pageDown",
      repeat = false,
    ) => intents.dispatch({ intent, source: "gamepad", repeat });

    expect(pad("moveDown").consumed).toBe(false);
    expect(pad("select").consumed).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();

    control(harness).focus();
    pad("moveDown");
    expect(active(harness)).toBe("ci");
    pad("moveUp");
    expect(active(harness)).toBe("re");
    pad("pageDown");
    expect(active(harness)).toBe("jp");
    pad("select");
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({ value: "jp" });
    pad("secondary");
    expect(onSecondarySelect).toHaveBeenCalledExactlyOnceWith({ value: "jp" });
    pad("select", true);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(pad("back").consumed).toBe(false);
  });

  it("keeps the highlighted option in view", async () => {
    const options = Array.from({ length: 30 }, (_, index) => ({
      value: `v${index}`,
      label: `Option ${index}`,
    }));
    const harness = render(
      { options },
      `<div><input /><div style="height: 80px; overflow: auto"></div></div>`,
    );
    const box = list(harness);
    control(harness).focus();
    for (let step = 0; step < 12; step += 1) press(harness, "ArrowDown");
    await tick();
    const node = item(harness, "v12").getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    expect(box.scrollTop).toBeGreaterThan(0);
    expect(node.top).toBeGreaterThanOrEqual(frame.top - 1);
    expect(node.bottom).toBeLessThanOrEqual(frame.bottom + 1);

    for (let step = 0; step < 12; step += 1) press(harness, "ArrowUp");
    await tick();
    expect(active(harness)).toBe("v0");
    expect(box.scrollTop).toBe(0);
  });
});
