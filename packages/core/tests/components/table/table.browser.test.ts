import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, server } from "vitest/browser";
import { connect } from "../../../src/components/table/table.connect";
import { machine } from "../../../src/components/table/table.machine";
import type {
  TableApi,
  TableItem,
  TableMachineProps,
  TableSchema,
} from "../../../src/components/table/table.types";
import { createIntentBus } from "../../../src/nav";
import { type ApplyProps, type DomPropTypes, mountMachine, unmountAll } from "../harness";

type Api = TableApi<DomPropTypes>;
type Harness = ReturnType<typeof mountMachine<TableSchema, Api>>;

declare module "vitest/browser" {
  interface BrowserCommands {
    touch: (
      steps: readonly { type: "start" | "move" | "end"; x: number; y: number }[],
    ) => Promise<void>;
  }
}

const FLAT: readonly TableItem[] = [
  { value: "alpha", label: "Alpha" },
  { value: "bravo", label: "Bravo" },
  { value: "charlie", label: "Charlie", disabled: true },
  { value: "delta", label: "Delta" },
  { value: "echo", label: "Echo" },
  { value: "foxtrot", label: "Foxtrot" },
  { value: "golf", label: "Golf" },
  { value: "hotel", label: "Hotel" },
  { value: "india", label: "India" },
  { value: "juliet", label: "Juliet" },
];

const TREE: readonly TableItem[] = [
  {
    value: "src",
    label: "src",
    children: [
      { value: "lib", label: "lib", children: [{ value: "util", label: "util.ts" }] },
      { value: "main", label: "main.ts" },
    ],
  },
  { value: "docs", label: "docs", children: [{ value: "guide", label: "guide.md" }] },
  { value: "readme", label: "readme.md" },
];

const COLUMNS = [
  { column: "name", sortable: true },
  { column: "size", sortable: true, sortFirst: "descending" as const },
  { column: "kind" },
];

interface SceneOptions {
  readonly props?: TableMachineProps;
  /** A button in the second cell of every row. */
  readonly actions?: boolean;
}

function paintTable(host: HTMLElement, api: Api, apply: ApplyProps, options: SceneOptions): void {
  const slot = (name: string): HTMLElement =>
    host.querySelector(`[data-slot="${name}"]`) as HTMLElement;

  apply(slot("root"), api.getRootProps());
  apply(slot("grid"), api.getGridProps());
  apply(slot("header"), api.getHeaderProps());
  apply(slot("header-row"), api.getHeaderRowProps());
  for (const column of COLUMNS) {
    apply(slot(`column:${column.column}`), api.getColumnHeaderProps(column));
    if (column.sortable !== true) continue;
    apply(slot(`sort:${column.column}`), api.getSortTriggerProps(column));
    apply(slot(`indicator:${column.column}`), api.getSortIndicatorProps(column));
  }
  const body = slot("body");
  apply(body, api.getBodyProps());

  const wanted = new Set(api.rows.map((row) => row.value));
  for (const child of [...body.children]) {
    if (!wanted.has((child as HTMLElement).dataset.slot ?? "")) child.remove();
  }
  api.rows.forEach((row, index) => {
    let node = body.querySelector<HTMLElement>(`[data-slot="${row.value}"]`);
    if (node === null) {
      node = document.createElement("tr");
      node.dataset.slot = row.value;
      node.style.blockSize = "24px";
      node.innerHTML = `<th><button></button><span>${row.node.label}</span></th><td></td>`;
      if (options.actions === true) {
        (node.lastElementChild as HTMLElement).innerHTML = "<button type=button>Open</button>";
      }
      body.insertBefore(node, body.children[index] ?? null);
    }
    apply(node, api.getRowProps({ value: row.value }));
    const [first, second] = [...node.children] as [Element, Element];
    apply(first, api.getCellProps({ column: "name", header: true }));
    apply(second, api.getCellProps({ column: "size" }));
    apply(first.firstElementChild as Element, api.getExpandTriggerProps({ value: row.value }));
  });
}

let scenes = 0;

function scene(options: SceneOptions = {}): Harness {
  scenes += 1;
  return mountMachine<TableSchema, Api>({
    machine,
    connect,
    id: `tb${scenes}`,
    html: `
      <div data-slot="root" style="height:150px;overflow:auto">
        <table data-slot="grid" style="border-collapse:collapse;line-height:16px">
          <thead data-slot="header">
            <tr data-slot="header-row" style="height:24px">
              <th data-slot="column:name" style="padding:0"><button data-slot="sort:name">Name<span data-slot="indicator:name"></span></button></th>
              <th data-slot="column:size" style="padding:0"><button data-slot="sort:size">Size<span data-slot="indicator:size"></span></button></th>
              <th data-slot="column:kind" style="padding:0">Kind</th>
            </tr>
          </thead>
          <tbody data-slot="body"></tbody>
        </table>
      </div>
      <button type="button" data-slot="outside">Elsewhere</button>
      <style>[data-slot="body"] th, [data-slot="body"] td { padding: 0 } [data-slot="body"] button { height: 16px; padding: 0 }</style>`,
    props: { items: FLAT, label: "Files", ...options.props },
    paint: (host, api, apply) => paintTable(host, api, apply, options),
  });
}

const part = (harness: Harness, slot: string): HTMLElement => {
  const node = harness.host.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
  if (node === null) throw new Error(`no "${slot}"`);
  return node;
};

const rows = (harness: Harness): HTMLElement[] => [
  ...harness.host.querySelectorAll<HTMLElement>('[data-slot="body"] > tr'),
];

const values = (harness: Harness): string[] =>
  rows(harness).map((node) => node.dataset.value ?? "");

const focused = (): string | null =>
  (document.activeElement as HTMLElement | null)?.dataset.value ?? null;

const tabStops = (harness: Harness): string[] =>
  rows(harness)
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

function doubleClick(node: HTMLElement): void {
  node.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function enter(harness: Harness): Promise<void> {
  await settle();
  const stop = tabStops(harness)[0];
  if (stop === undefined) throw new Error("no tab stop");
  part(harness, stop).focus();
}

const announced = (): string | null | undefined =>
  document.querySelector('[data-sui-live-region="polite"]')?.textContent;

afterEach(() => unmountAll());

describe("table semantics", () => {
  it("is a grid with a counted, indexed rows and no level when flat", async () => {
    const harness = scene();
    await settle();

    const grid = part(harness, "grid");
    expect(grid.getAttribute("role")).toBe("grid");
    expect(grid.getAttribute("aria-label")).toBe("Files");
    expect(grid.getAttribute("aria-rowcount")).toBe("11");
    expect(grid.hasAttribute("aria-multiselectable")).toBe(false);
    expect(part(harness, "header-row").getAttribute("aria-rowindex")).toBe("1");
    expect(part(harness, "alpha").getAttribute("aria-rowindex")).toBe("2");
    expect(part(harness, "juliet").getAttribute("aria-rowindex")).toBe("11");
    expect(part(harness, "alpha").hasAttribute("aria-level")).toBe(false);
    expect(part(harness, "alpha").hasAttribute("aria-selected")).toBe(false);
    expect(part(harness, "charlie").getAttribute("aria-disabled")).toBe("true");
    expect(part(harness, "alpha").firstElementChild?.getAttribute("role")).toBe("rowheader");
    expect(part(harness, "alpha").lastElementChild?.getAttribute("role")).toBe("gridcell");
    expect(tabStops(harness)).toEqual(["alpha"]);
  });

  it("is a treegrid with levels when nested", async () => {
    const harness = scene({
      props: { items: TREE, defaultExpanded: ["src"], selectionMode: "multiple" },
    });
    await settle();

    expect(part(harness, "grid").getAttribute("role")).toBe("treegrid");
    expect(part(harness, "grid").getAttribute("aria-multiselectable")).toBe("true");
    const lib = part(harness, "lib");
    expect(lib.getAttribute("aria-level")).toBe("2");
    expect(lib.getAttribute("aria-posinset")).toBe("1");
    expect(lib.getAttribute("aria-setsize")).toBe("2");
    expect(lib.getAttribute("aria-expanded")).toBe("false");
    expect(lib.getAttribute("aria-selected")).toBe("false");
    expect(lib.style.getPropertyValue("--sui-table-level")).toBe("2");
    expect(part(harness, "main").hasAttribute("aria-expanded")).toBe(false);
  });

  it("publishes aria-sort on the sortable columns only", async () => {
    const harness = scene();
    await settle();
    expect(part(harness, "column:name").getAttribute("aria-sort")).toBe("none");
    expect(part(harness, "column:kind").hasAttribute("aria-sort")).toBe(false);

    click(part(harness, "sort:name"));
    await settle();
    expect(part(harness, "column:name").getAttribute("aria-sort")).toBe("ascending");
    click(part(harness, "sort:name"));
    await settle();
    expect(part(harness, "column:name").getAttribute("aria-sort")).toBe("descending");
    expect(part(harness, "column:size").getAttribute("aria-sort")).toBe("none");
  });
});

describe("table keyboard", () => {
  it("walks the rows, Home, End and the page keys, stepping over disabled rows", async () => {
    const harness = scene();
    await enter(harness);

    expect(press("ArrowDown")).toBe(true);
    expect(focused()).toBe("bravo");
    press("ArrowDown");
    expect(focused()).toBe("delta");
    press("ArrowUp");
    expect(focused()).toBe("bravo");
    press("End");
    expect(focused()).toBe("juliet");
    press("Home");
    expect(focused()).toBe("alpha");
    expect(press("PageDown")).toBe(true);
    expect(focused()).toBe("foxtrot");
    press("PageUp");
    expect(focused()).toBe("alpha");
  });

  it("extends with Shift, moves quietly with Ctrl and takes all with Ctrl+A", async () => {
    const harness = scene({ props: { selectionMode: "multiple" } });
    await enter(harness);

    press("ArrowDown", { ctrlKey: true });
    expect(focused()).toBe("bravo");
    expect(harness.api().value).toEqual([]);
    press(" ");
    release(" ");
    expect(harness.api().value).toEqual(["bravo"]);
    press("ArrowDown", { shiftKey: true });
    press("ArrowDown", { shiftKey: true });
    expect(harness.api().value).toEqual(["bravo", "delta", "echo"]);
    press("a", { ctrlKey: true });
    expect(harness.api().value).toHaveLength(9);
    expect(harness.api().selectionState).toBe("all");
  });

  it("starts a Shift range at the focused row when there is no anchor yet", async () => {
    const harness = scene({ props: { selectionMode: "multiple" } });
    await enter(harness);
    press("End", { shiftKey: true });
    expect(focused()).toBe("juliet");
    expect(harness.api().value).toHaveLength(9);
    expect(harness.api().selectionState).toBe("all");
    press("Home", { shiftKey: true });
    expect(harness.api().value).toEqual(["alpha"]);
  });

  it("extends to the row on Shift+Space", async () => {
    const harness = scene({ props: { selectionMode: "multiple" } });
    await enter(harness);
    release(" ");
    press("ArrowDown", { ctrlKey: true });
    press("ArrowDown", { ctrlKey: true });
    press(" ", { shiftKey: true });
    release(" ", { shiftKey: true });
    expect(harness.api().value).toEqual(["alpha", "bravo", "delta"]);
  });

  it("lets the selection follow the focus in single mode, except on Ctrl+arrow", async () => {
    const harness = scene({ props: { selectionMode: "single" } });
    await enter(harness);
    press("ArrowDown");
    expect(harness.api().value).toEqual(["bravo"]);
    press("ArrowDown", { ctrlKey: true });
    expect(focused()).toBe("delta");
    expect(harness.api().value).toEqual(["bravo"]);
  });

  it("calls onAction on Enter instead of expanding", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { items: TREE, onAction } });
    await enter(harness);
    expect(press("Enter")).toBe(true);
    expect(onAction.mock.calls).toEqual([[{ value: "src" }]]);
    expect(harness.api().expanded).toEqual([]);
  });

  it("expands on Enter without onAction", async () => {
    const harness = scene({ props: { items: TREE } });
    await enter(harness);
    press("Enter");
    expect(harness.api().expanded).toEqual(["src"]);
  });

  it("jumps by typeahead", async () => {
    const harness = scene();
    await enter(harness);
    press("g");
    expect(focused()).toBe("golf");
    await wait(400);
    press("b");
    expect(focused()).toBe("bravo");
  });

  it("expands, enters the first child, collapses and goes to the parent", async () => {
    const harness = scene({ props: { items: TREE } });
    await enter(harness);

    press("ArrowRight");
    await settle();
    expect(harness.api().expanded).toEqual(["src"]);
    expect(focused()).toBe("src");
    press("ArrowRight");
    expect(focused()).toBe("lib");
    press("ArrowLeft");
    expect(focused()).toBe("src");
    press("ArrowLeft");
    expect(harness.api().expanded).toEqual([]);
  });

  it("mirrors the two arrows in rtl", async () => {
    const harness = scene({ props: { items: TREE, dir: "rtl" } });
    await enter(harness);
    press("ArrowRight");
    expect(harness.api().expanded).toEqual([]);
    press("ArrowLeft");
    expect(harness.api().expanded).toEqual(["src"]);
    press("ArrowRight");
    expect(harness.api().expanded).toEqual([]);
  });

  it("adopts the row of a control that takes the focus", async () => {
    const harness = scene({ actions: true });
    await enter(harness);
    part(harness, "delta").querySelector<HTMLElement>("td button")?.focus();
    await settle();
    expect(harness.api().highlightedValue).toBe("delta");
    expect(tabStops(harness)).toEqual(["delta"]);
  });
});

describe("table sort", () => {
  it("cycles from sortFirst and keeps two states unless clearable", async () => {
    const onSortChange = vi.fn();
    const harness = scene({ props: { onSortChange } });
    await settle();

    click(part(harness, "sort:size"));
    expect(harness.api().sort).toEqual({ column: "size", direction: "descending" });
    click(part(harness, "sort:size"));
    expect(harness.api().sort).toEqual({ column: "size", direction: "ascending" });
    click(part(harness, "sort:size"));
    expect(harness.api().sort).toEqual({ column: "size", direction: "descending" });
    expect(onSortChange).toHaveBeenCalledTimes(3);
  });

  it("removes the sort on the third press when clearable", async () => {
    const harness = scene({ props: { sortClearable: true } });
    await settle();
    click(part(harness, "sort:name"));
    click(part(harness, "sort:name"));
    click(part(harness, "sort:name"));
    expect(harness.api().sort).toBeNull();
  });

  it("stays where a controlled owner keeps it", async () => {
    const onSortChange = vi.fn();
    const harness = scene({ props: { sort: null, onSortChange } });
    await settle();
    click(part(harness, "sort:name"));
    await settle();
    expect(onSortChange).toHaveBeenCalledWith({ sort: { column: "name", direction: "ascending" } });
    expect(part(harness, "column:name").getAttribute("aria-sort")).toBe("none");
  });

  it("announces the sort", async () => {
    const harness = scene({ props: { sortClearable: true } });
    await settle();
    click(part(harness, "sort:name"));
    await vi.waitFor(() => expect(announced()).toBe("Sorted by Name, ascending"));
    click(part(harness, "sort:name"));
    await vi.waitFor(() => expect(announced()).toBe("Sorted by Name, descending"));
    click(part(harness, "sort:name"));
    await vi.waitFor(() => expect(announced()).toBe("Not sorted"));
  });
});

describe("table clicks", () => {
  it("selects on click and acts on double click", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { selectionMode: "single", onAction } });
    await settle();

    click(part(harness, "delta"));
    expect(harness.api().value).toEqual(["delta"]);
    expect(focused()).toBe("delta");
    expect(onAction).not.toHaveBeenCalled();
    doubleClick(part(harness, "delta"));
    expect(onAction.mock.calls).toEqual([[{ value: "delta" }]]);
  });

  it("acts on a click when selectOnClick is off", async () => {
    const onAction = vi.fn();
    const harness = scene({
      props: { selectionMode: "single", selectOnClick: false, onAction },
    });
    await settle();
    click(part(harness, "delta"));
    expect(onAction.mock.calls).toEqual([[{ value: "delta" }]]);
    expect(harness.api().value).toEqual([]);
    doubleClick(part(harness, "delta"));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it.skipIf(server.browser !== "chromium")(
    "selects on a tap and acts once on two quick taps of a finger",
    async () => {
      const onAction = vi.fn();
      const harness = scene({ props: { selectionMode: "single", onAction } });
      await settle();
      const row = part(harness, "delta");
      row.style.touchAction = "manipulation";
      const box = (row.lastElementChild as HTMLElement).getBoundingClientRect();
      const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      const tap = [
        { type: "start", ...at },
        { type: "end", ...at },
      ] as const;
      let doubles = 0;
      row.addEventListener("dblclick", () => {
        doubles += 1;
      });

      await commands.touch(tap);
      await vi.waitFor(() => expect(harness.api().value).toEqual(["delta"]));
      expect(onAction).not.toHaveBeenCalled();
      await wait(1000);

      await commands.touch([...tap, ...tap]);
      await wait(300);
      expect({ doubles, actions: onAction.mock.calls }).toEqual({
        doubles: 1,
        actions: [[{ value: "delta" }]],
      });
    },
  );

  it("toggles on a Ctrl click and ranges on a Shift click", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { selectionMode: "multiple", onAction } });
    await settle();
    click(part(harness, "bravo"), { ctrlKey: true });
    click(part(harness, "echo"), { ctrlKey: true });
    expect(harness.api().value).toEqual(["bravo", "echo"]);
    click(part(harness, "golf"), { shiftKey: true });
    expect(harness.api().value).toEqual(["echo", "foxtrot", "golf"]);
    expect(onAction).not.toHaveBeenCalled();
  });

  it("toggles a branch from its expand button without selecting", async () => {
    const harness = scene({ props: { items: TREE, selectionMode: "single" } });
    await settle();
    click(part(harness, "src").querySelector("button") as HTMLElement);
    await settle();
    expect(values(harness)).toContain("lib");
    expect(harness.api().value).toEqual([]);
  });
});

describe("table disabled", () => {
  it("steps over a disabled row and ignores its click", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { selectionMode: "single", onAction } });
    await settle();
    click(part(harness, "charlie"));
    doubleClick(part(harness, "charlie"));
    expect(harness.api().value).toEqual([]);
    expect(onAction).not.toHaveBeenCalled();
  });

  it("leaves the highlighted row alone on Enter and Space from a focused disabled row", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { selectionMode: "multiple", onAction } });
    await enter(harness);
    part(harness, "charlie").focus();

    press("Enter");
    expect(press(" ")).toBe(true);
    release(" ");
    release(" ", { shiftKey: true });
    expect(onAction).not.toHaveBeenCalled();
    expect(harness.api().value).toEqual([]);

    press("ArrowDown");
    expect(focused()).toBe("bravo");
  });

  it("toggles nothing on a gamepad secondary while a disabled row has the focus", async () => {
    const bus = createIntentBus();
    const harness = scene({ props: { intents: bus, selectionMode: "multiple" } });
    await enter(harness);
    part(harness, "charlie").focus();

    expect(bus.dispatch({ intent: "secondary", source: "gamepad" }).consumed).toBe(false);
    expect(harness.api().value).toEqual([]);
  });

  it("does nothing at all when disabled", async () => {
    const onAction = vi.fn();
    const harness = scene({ props: { disabled: true, selectionMode: "multiple", onAction } });
    await settle();

    expect(tabStops(harness)).toEqual([]);
    expect(part(harness, "grid").getAttribute("aria-disabled")).toBe("true");
    expect((part(harness, "sort:name") as HTMLButtonElement).disabled).toBe(true);
    part(harness, "alpha").focus();
    click(part(harness, "alpha"));
    press("ArrowDown");
    press("Enter");
    press("a", { ctrlKey: true });
    release(" ");
    expect(harness.api().value).toEqual([]);
    expect(focused()).toBe("alpha");
    expect(onAction).not.toHaveBeenCalled();
  });
});
