import { afterEach, describe, expect, it, vi } from "vitest";
import { getTreeRows } from "../../../src/collection/tree";
import { connect } from "../../../src/components/tree-view/tree-view.connect";
import { machine } from "../../../src/components/tree-view/tree-view.machine";
import type {
  TreeViewApi,
  TreeViewMachineProps,
  TreeViewSchema,
} from "../../../src/components/tree-view/tree-view.types";
import { createIntentBus, type IntentBus } from "../../../src/nav";
import { type ApplyProps, type DomPropTypes, mountMachine, unmountAll } from "../harness";

type Api = TreeViewApi<DomPropTypes>;
type Harness = ReturnType<typeof mountMachine<TreeViewSchema, Api>>;

interface Node {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly children?: readonly Node[];
}

const FILES: readonly Node[] = [
  {
    value: "src",
    label: "src",
    children: [
      { value: "lib", label: "lib", children: [{ value: "util", label: "util.ts" }] },
      { value: "main", label: "main.ts" },
      { value: "secret", label: "secret.ts", disabled: true },
    ],
  },
  { value: "docs", label: "docs", children: [{ value: "guide", label: "guide.md" }] },
  { value: "empty", label: "empty", children: [] },
  { value: "readme", label: "readme.md" },
];

interface SceneOptions {
  readonly props?: TreeViewMachineProps;
  readonly items?: () => readonly Node[];
  readonly notes?: Record<string, string>;
}

/** Keyed reconciliation: a row that stays is never moved, so it keeps the focus. */
function paintTree(host: HTMLElement, api: Api, apply: ApplyProps, options: SceneOptions): void {
  const put = (slot: string, values: Record<string, unknown>): void => {
    const node = host.querySelector(`[data-slot="${slot}"]`);
    if (node !== null) apply(node, values);
  };
  const content = host.querySelector('[data-slot="content"]') as HTMLElement;

  const wanted: { slot: string; text: string; values: Record<string, unknown> }[] = [];
  for (const row of getTreeRows(options.items?.() ?? FILES, api.expanded)) {
    const note = row.expanded === true ? options.notes?.[row.value] : undefined;
    wanted.push({
      slot: `item:${row.value}`,
      text: row.node.label,
      values: api.getItemProps({
        value: row.value,
        disabled: row.node.disabled,
        level: row.level,
        position: row.position,
        size: row.size,
        expanded: row.expanded,
        note: note !== undefined,
      }),
    });
    if (note === undefined) continue;
    wanted.push({
      slot: `note:${row.value}`,
      text: note,
      values: api.getNoteProps({ value: row.value, level: row.level + 1 }),
    });
  }

  const slots = new Set(wanted.map((entry) => entry.slot));
  for (const child of [...content.children]) {
    if (!slots.has((child as HTMLElement).dataset.slot ?? "")) child.remove();
  }
  wanted.forEach((entry, index) => {
    let node = content.querySelector<HTMLElement>(`[data-slot="${entry.slot}"]`);
    if (node === null) {
      node = document.createElement("div");
      node.dataset.slot = entry.slot;
      node.style.blockSize = "24px";
      content.insertBefore(node, content.children[index] ?? null);
    }
    if (node.textContent !== entry.text) node.textContent = entry.text;
    apply(node, entry.values);
  });

  put("root", api.getRootProps());
  put("label", api.getLabelProps());
  put("content", api.getContentProps());
}

let scenes = 0;

function scene(options: SceneOptions = {}): Harness {
  scenes += 1;
  return mountMachine<TreeViewSchema, Api>({
    machine,
    connect,
    id: `t${scenes}`,
    html: `
      <div data-slot="root">
        <span data-slot="label">Files</span>
        <div data-slot="content" style="block-size:96px;overflow:auto"></div>
      </div>
      <button type="button" data-slot="outside">Elsewhere</button>`,
    props: options.props,
    paint: (host, api, apply) => paintTree(host, api, apply, options),
  });
}

function row(harness: Harness, value: string): HTMLElement {
  const node = harness.host.querySelector<HTMLElement>(`[data-slot="item:${value}"]`);
  if (node === null) throw new Error(`no row "${value}"`);
  return node;
}

const rows = (harness: Harness): string[] =>
  [...harness.host.querySelectorAll<HTMLElement>('[role="treeitem"]')].map(
    (node) => node.dataset.value ?? "",
  );

const focused = (): string | null =>
  (document.activeElement as HTMLElement | null)?.dataset.value ?? null;

const tabStops = (harness: Harness): string[] =>
  [...harness.host.querySelectorAll<HTMLElement>('[role="treeitem"]')]
    .filter((node) => node.tabIndex === 0)
    .map((node) => node.dataset.value ?? "");

function press(key: string, init: KeyboardEventInit = {}): boolean {
  const node = (document.activeElement ?? document.body) as HTMLElement;
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  node.dispatchEvent(event);
  return event.defaultPrevented;
}

function release(key: string, init: KeyboardEventInit = {}): void {
  const node = (document.activeElement ?? document.body) as HTMLElement;
  node.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true, cancelable: true, ...init }));
}

function click(node: HTMLElement, init: MouseEventInit = {}): void {
  node.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...init }));
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function enter(harness: Harness): Promise<void> {
  await settle();
  const stop = tabStops(harness)[0];
  if (stop === undefined) throw new Error("no tab stop");
  row(harness, stop).focus();
}

afterEach(() => unmountAll());

describe("tree-view rows", () => {
  it("publishes the tree semantics on flat rows", async () => {
    const harness = scene({ props: { defaultExpanded: ["src"] } });
    await settle();

    const content = harness.host.querySelector('[data-slot="content"]') as HTMLElement;
    expect(content.getAttribute("role")).toBe("tree");
    expect(content.getAttribute("aria-labelledby")).toContain("label");
    expect(rows(harness)).toEqual(["src", "lib", "main", "secret", "docs", "empty", "readme"]);

    const lib = row(harness, "lib");
    expect(lib.getAttribute("aria-level")).toBe("2");
    expect(lib.getAttribute("aria-posinset")).toBe("1");
    expect(lib.getAttribute("aria-setsize")).toBe("3");
    expect(lib.getAttribute("aria-expanded")).toBe("false");
    expect(lib.getAttribute("aria-selected")).toBe("false");
    expect(lib.style.getPropertyValue("--sui-tree-view-level")).toBe("2");
    expect(row(harness, "main").hasAttribute("aria-expanded")).toBe(false);
    expect(row(harness, "secret").getAttribute("aria-disabled")).toBe("true");
  });

  it("holds one tab stop, on the selection when there is one", async () => {
    const harness = scene();
    await settle();
    expect(tabStops(harness)).toEqual(["src"]);

    const selected = scene({ props: { defaultValue: ["docs"] } });
    await settle();
    expect(tabStops(selected)).toEqual(["docs"]);
  });
});

describe("tree-view keyboard", () => {
  it("walks the visible rows, Home, End and the page keys, stepping over disabled rows", async () => {
    const harness = scene({ props: { defaultExpanded: ["src"] } });
    await enter(harness);

    expect(press("ArrowDown")).toBe(true);
    expect(focused()).toBe("lib");
    press("ArrowDown");
    press("ArrowDown");
    expect(focused()).toBe("docs");
    press("ArrowUp");
    expect(focused()).toBe("main");
    press("End");
    expect(focused()).toBe("readme");
    press("PageUp");
    expect(focused()).toBe("main");
    press("PageDown");
    expect(focused()).toBe("readme");
    press("Home");
    expect(focused()).toBe("src");
    expect(harness.api().value).toEqual(["src"]);
  });

  it("expands, then enters the branch, and does nothing on a leaf", async () => {
    const onExpandedChange = vi.fn();
    const harness = scene({ props: { onExpandedChange } });
    await enter(harness);

    expect(press("ArrowRight")).toBe(true);
    expect(onExpandedChange).toHaveBeenLastCalledWith({ expanded: ["src"] });
    expect(focused()).toBe("src");
    press("ArrowRight");
    expect(focused()).toBe("lib");
    press("ArrowDown");
    expect(press("ArrowRight")).toBe(true);
    expect(focused()).toBe("main");
    expect(harness.api().expanded).toEqual(["src"]);
  });

  it("collapses, or moves to the parent row", async () => {
    const harness = scene({ props: { defaultExpanded: ["src", "lib"] } });
    await enter(harness);
    press("ArrowDown");
    press("ArrowDown");
    expect(focused()).toBe("util");

    press("ArrowLeft");
    expect(focused()).toBe("lib");
    press("ArrowLeft");
    expect(harness.api().expanded).toEqual(["src"]);
    expect(focused()).toBe("lib");
    press("ArrowLeft");
    expect(focused()).toBe("src");
    press("ArrowLeft");
    expect(harness.api().expanded).toEqual([]);
    expect(press("ArrowLeft")).toBe(true);
    expect(focused()).toBe("src");
  });

  it("mirrors the two arrows in rtl, and leaves Alt+arrow to the browser", async () => {
    const harness = scene({ props: { dir: "rtl" } });
    await enter(harness);

    press("ArrowRight");
    expect(harness.api().expanded).toEqual([]);
    press("ArrowLeft");
    expect(harness.api().expanded).toEqual(["src"]);
    press("ArrowRight");
    expect(harness.api().expanded).toEqual([]);
    expect(press("ArrowLeft", { altKey: true })).toBe(false);
  });

  it("expands every sibling branch on *, ahead of the typeahead", async () => {
    const harness = scene();
    await enter(harness);

    expect(press("*", { shiftKey: true })).toBe(true);
    expect(harness.api().expanded).toEqual(["src", "docs", "empty"]);
    expect(focused()).toBe("src");
  });

  it("jumps by typeahead", async () => {
    const harness = scene();
    await enter(harness);

    press("r");
    expect(focused()).toBe("readme");
    await wait(400);
    press("d");
    expect(focused()).toBe("docs");
  });

  it("selects and toggles the branch on Enter, and acts once", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { onAction, selectOnHighlight: false } });
    await enter(harness);

    expect(press("Enter")).toBe(true);
    expect(harness.api().value).toEqual(["src"]);
    expect(harness.api().expanded).toEqual(["src"]);
    expect(onAction.mock.calls).toEqual([[{ value: "src" }]]);
  });

  it("does the same on a plain click", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { onAction } });
    await settle();

    click(row(harness, "docs"));
    expect(harness.api().value).toEqual(["docs"]);
    expect(harness.api().expanded).toEqual(["docs"]);
    expect(focused()).toBe("docs");
    expect(onAction.mock.calls).toEqual([[{ value: "docs" }]]);
  });

  it("selects on Space without expanding or acting", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { onAction, selectOnHighlight: false } });
    await enter(harness);

    expect(press(" ")).toBe(true);
    release(" ");
    expect(harness.api().value).toEqual(["src"]);
    expect(harness.api().expanded).toEqual([]);
    expect(onAction).not.toHaveBeenCalled();
  });
});

describe("tree-view multiple selection", () => {
  const props: TreeViewMachineProps = { selectionMode: "multiple", defaultExpanded: ["src"] };

  it("extends with Shift, takes all with Ctrl+A and moves quietly with Ctrl", async () => {
    const harness = scene({ props });
    await enter(harness);

    press("ArrowDown", { ctrlKey: true });
    expect(harness.api().value).toEqual([]);
    release(" ");
    expect(harness.api().value).toEqual(["lib"]);
    press("ArrowDown", { shiftKey: true });
    expect(harness.api().value).toEqual(["lib", "main"]);
    press("a", { ctrlKey: true });
    expect(harness.api().value).toEqual(["src", "lib", "main", "docs", "empty", "readme"]);
  });

  it("starts a Shift range at the focused row when there is no anchor yet", async () => {
    const harness = scene({ props });
    await enter(harness);
    press("ArrowDown", { shiftKey: true });
    expect(harness.api().value).toEqual(["src", "lib"]);
  });

  it("only changes the selection on a Ctrl or Shift click", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { ...props, onAction } });
    await settle();

    click(row(harness, "main"), { ctrlKey: true });
    click(row(harness, "docs"), { ctrlKey: true });
    click(row(harness, "readme"), { shiftKey: true });
    expect(harness.api().value).toEqual(["docs", "empty", "readme"]);
    expect(harness.api().expanded).toEqual(["src"]);
    expect(onAction).not.toHaveBeenCalled();
  });

  it("keeps the selection of a row a collapse hides", async () => {
    const harness = scene({ props: { ...props, defaultValue: ["main"] } });
    await settle();

    harness.api().setExpanded([]);
    await settle();
    expect(rows(harness)).not.toContain("main");
    expect(harness.api().value).toEqual(["main"]);
  });
});

describe("tree-view focus rescue", () => {
  async function onUtil(): Promise<Harness> {
    const harness = scene({ props: { defaultExpanded: ["src", "lib"] } });
    await enter(harness);
    press("ArrowDown");
    press("ArrowDown");
    expect(focused()).toBe("util");
    return harness;
  }

  it("goes to the nearest ancestor still visible when one collapses", async () => {
    const harness = await onUtil();
    harness.api().setExpanded(["src"]);
    await settle();
    expect(focused()).toBe("lib");
    expect(harness.api().highlightedValue).toBe("lib");
  });

  it("climbs past a collapsed parent", async () => {
    const harness = await onUtil();
    harness.api().setExpanded(["lib"]);
    await settle();
    expect(focused()).toBe("src");
    expect(harness.api().highlightedValue).toBe("src");
  });

  it("follows a controlled `expanded`", async () => {
    const harness = scene({ props: { expanded: ["src"] } });
    await enter(harness);
    press("ArrowDown");
    harness.setProps({ expanded: [] });
    await settle();
    expect(focused()).toBe("src");
  });

  it("takes the next row when the highlighted one is removed for another reason", async () => {
    let items = FILES;
    const harness = scene({ items: () => items });
    await enter(harness);
    press("ArrowDown");
    expect(focused()).toBe("docs");

    items = FILES.filter((node) => node.value !== "docs");
    harness.setProps({});
    await settle();
    expect(focused()).toBe("empty");
  });

  it("leaves the focus alone when the row is removed after the user has left", async () => {
    let items = FILES;
    const harness = scene({ items: () => items });
    await enter(harness);
    press("ArrowDown");
    expect(focused()).toBe("docs");

    (document.activeElement as HTMLElement).blur();
    await settle();
    items = FILES.filter((node) => node.value !== "docs");
    harness.setProps({});
    await settle();

    expect(document.activeElement).toBe(document.body);
    expect(harness.api().highlightedValue).toBe("empty");
  });
});

describe("tree-view disabled", () => {
  it("does nothing at all on a disabled row or a disabled tree", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { defaultExpanded: ["src"], onAction } });
    await settle();
    click(row(harness, "secret"));
    expect(harness.api().value).toEqual([]);

    const off = scene({ props: { disabled: true, onAction } });
    await settle();
    expect(tabStops(off)).toEqual([]);
    row(off, "src").focus();
    click(row(off, "src"));
    press("ArrowRight");
    press("Enter");
    press("*");
    expect(off.api().expanded).toEqual([]);
    expect(off.api().value).toEqual([]);
    expect(onAction).not.toHaveBeenCalled();
  });
});

describe("tree-view on a focused disabled row", () => {
  it("leaves the highlighted row alone on Enter and Space", async () => {
    const onAction = vi.fn();
    const harness = scene({
      props: { selectionMode: "multiple", defaultExpanded: ["src"], onAction },
    });
    await enter(harness);
    press("ArrowDown", { ctrlKey: true });
    press("ArrowDown", { ctrlKey: true });
    row(harness, "secret").focus();

    press("Enter");
    expect(press(" ")).toBe(true);
    release(" ");
    release(" ", { shiftKey: true });
    expect(onAction).not.toHaveBeenCalled();
    expect(harness.api().value).toEqual([]);

    press("ArrowDown");
    expect(focused()).toBe("docs");
  });
});

describe("tree-view on a gamepad, over a disabled row", () => {
  it("toggles nothing on secondary", async () => {
    const bus = createIntentBus();
    const harness = scene({
      props: { intents: bus, selectionMode: "multiple", defaultExpanded: ["src"] },
    });
    await enter(harness);
    row(harness, "secret").focus();

    expect(bus.dispatch({ intent: "secondary", source: "gamepad" }).consumed).toBe(false);
    expect(harness.api().value).toEqual([]);
  });
});

describe("tree-view on a gamepad", () => {
  function withPad(props: TreeViewMachineProps = {}): { harness: Harness; bus: IntentBus } {
    const bus = createIntentBus();
    return { harness: scene({ props: { intents: bus, ...props } }), bus };
  }
  const pad = (bus: IntentBus, intent: Parameters<IntentBus["dispatch"]>[0]["intent"]): boolean =>
    bus.dispatch({ intent, source: "gamepad" }).consumed;

  it("walks, expands, enters and collapses", async () => {
    const { harness, bus } = withPad();
    await enter(harness);

    expect(pad(bus, "moveRight")).toBe(true);
    expect(harness.api().expanded).toEqual(["src"]);
    expect(pad(bus, "moveRight")).toBe(true);
    expect(focused()).toBe("lib");
    expect(pad(bus, "moveDown")).toBe(true);
    expect(focused()).toBe("main");
    expect(pad(bus, "moveLeft")).toBe(true);
    expect(focused()).toBe("src");
    expect(pad(bus, "moveLeft")).toBe(true);
    expect(harness.api().expanded).toEqual([]);
  });

  it("declines what it has nothing to do with", async () => {
    const { harness, bus } = withPad();
    await enter(harness);

    expect(pad(bus, "moveLeft")).toBe(false);
    expect(pad(bus, "moveUp")).toBe(false);
    press("End");
    expect(pad(bus, "moveRight")).toBe(false);
    expect(pad(bus, "moveLeft")).toBe(false);
    expect(pad(bus, "moveDown")).toBe(false);
    press("ArrowUp");
    expect(pad(bus, "moveRight")).toBe(true);
    expect(pad(bus, "moveRight")).toBe(false);
    expect(focused()).toBe("empty");
  });

  it("toggles on secondary in multiple only", async () => {
    const { harness, bus } = withPad({ selectionMode: "multiple" });
    await enter(harness);
    expect(pad(bus, "secondary")).toBe(true);
    expect(harness.api().value).toEqual(["src"]);

    const single = withPad();
    await enter(single.harness);
    expect(pad(single.bus, "secondary")).toBe(false);
  });
});

describe("tree-view notes", () => {
  const region = (): string =>
    document.querySelector('[data-sui-live-region="polite"]')?.textContent ?? "";
  const clear = (): void => {
    const node = document.querySelector('[data-sui-live-region="polite"]');
    if (node !== null) node.textContent = "";
  };

  it("describes its branch and is announced when it appears or changes", async () => {
    const notes: Record<string, string> = { empty: "Loading" };
    const harness = scene({ notes });
    await enter(harness);
    clear();
    press("End");
    press("ArrowUp");
    press("ArrowRight");
    await wait(20);

    const note = harness.host.querySelector('[data-slot="note:empty"]') as HTMLElement;
    expect(row(harness, "empty").getAttribute("aria-describedby")).toBe(note.id);
    expect(note.hasAttribute("role")).toBe(false);
    expect(note.dataset.level).toBe("2");
    expect(region()).toBe("Loading");

    (note.firstChild as Text).data = "Empty folder";
    await wait(20);
    expect(region()).toBe("Empty folder");
  });

  it("stays silent while the focus is elsewhere", async () => {
    const harness = scene({ notes: { empty: "Loading" } });
    await settle();
    clear();
    harness.api().setExpanded(["empty"]);
    await wait(20);
    expect(region()).toBe("");
  });
});

describe("tree-view accessibility", () => {
  it("passes axe in both modes, a note included", async () => {
    const { run } = await import("axe-core");
    const single = scene({
      props: { defaultExpanded: ["src", "empty"], defaultValue: ["main"] },
      notes: { empty: "Empty folder" },
    });
    const multiple = scene({ props: { selectionMode: "multiple", defaultExpanded: ["src"] } });
    await settle();

    for (const harness of [single, multiple]) {
      const results = await run(harness.host, {
        resultTypes: ["violations", "incomplete"],
        rules: { "color-contrast": { enabled: false } },
      });
      expect([...results.violations, ...results.incomplete].map((entry) => entry.id)).toEqual([]);
    }
  });
});
