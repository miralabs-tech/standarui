import { act, type ReactNode, useEffect, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ButtonRoot } from "../../../src/components/button/button";
import { Menu } from "../../../src/components/menu/composed";
import {
  Table,
  type TableColumn,
  type TableComposedProps,
} from "../../../src/components/table/composed";
import type { InputSystem } from "../../../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../../../src/nav";
import {
  expectNoAxeViolations,
  fire,
  mount,
  queryPart,
  queryParts,
  realKey,
  settle,
  twoFrames,
  unmountAll,
  waitFor,
} from "../../render-harness";

afterEach(() => unmountAll());

interface Entry {
  readonly value: string;
  readonly label: string;
  readonly children?: readonly Entry[] | undefined;
}

const FLAT: readonly Entry[] = [
  { value: "alpha", label: "Alpha" },
  { value: "bravo", label: "Bravo" },
  { value: "charlie", label: "Charlie" },
  { value: "delta", label: "Delta" },
];

const NESTED: readonly Entry[] = [
  {
    value: "src",
    label: "src",
    children: [{ value: "main", label: "main.ts" }],
  },
  { value: "docs", label: "docs", children: [{ value: "guide", label: "guide.md" }] },
  { value: "readme", label: "README.md" },
];

const NAME: TableColumn<Entry> = {
  value: "name",
  label: "Name",
  sortable: true,
  cell: (item) => item.label,
};

const PLAIN: readonly TableColumn<Entry>[] = [
  NAME,
  { value: "key", label: "Key", cell: (item) => item.value },
];

const onPress = vi.fn();

const ACTIONS: readonly TableColumn<Entry>[] = [
  NAME,
  {
    value: "actions",
    label: "Actions",
    cell: (item) => (
      <>
        <button type="button" onClick={onPress}>{`Open ${item.value}`}</button>
        <button type="button">{`Copy ${item.value}`}</button>
      </>
    ),
  },
  {
    value: "note",
    label: "Note",
    cell: (item) => <input aria-label={`Note ${item.value}`} defaultValue="text" />,
  },
];

const row = (value: string): HTMLElement => {
  const node = document.querySelector<HTMLElement>(`tr[data-value="${value}"]`);
  if (node === null) throw new Error(`no row "${value}"`);
  return node;
};

const button = (name: string): HTMLButtonElement => {
  const node = [...document.querySelectorAll("button")].find((entry) => entry.textContent === name);
  if (node === undefined) throw new Error(`no button "${name}"`);
  return node;
};

const focusRow = async (value: string): Promise<void> => {
  fire(() => row(value).focus());
  await settle();
};

const onRow = (value: string): Promise<void> =>
  waitFor(() => expect(document.activeElement).toBe(row(value)));

const onNode = (node: () => Element): Promise<void> =>
  waitFor(() => expect(document.activeElement).toBe(node()));

function Files(props: Partial<TableComposedProps<Entry>>): ReactNode {
  return <Table label="Files" items={FLAT} columns={PLAIN} {...props} />;
}

describe("table in React", () => {
  it("passes axe flat, nested and with checkboxes", async () => {
    const flat = mount(<Files />);
    await settle();
    await expectNoAxeViolations(flat.container);
    flat.unmount();

    const nested = mount(<Files items={NESTED} defaultExpanded={["src"]} />);
    await settle();
    await expectNoAxeViolations(nested.container);
    nested.unmount();

    const checked = mount(
      <Files
        selectionMode="multiple"
        selectAllLabel="Select every file"
        defaultValue={["bravo"]}
      />,
    );
    await settle();
    await expectNoAxeViolations(checked.container);
  });
});

describe("a sortable column with an icon header", () => {
  it("is announced by its label", async () => {
    const columns: readonly TableColumn<Entry>[] = [
      NAME,
      {
        value: "size",
        label: "Size",
        sortable: true,
        header: <svg aria-hidden="true" />,
        cell: (item) => item.value,
      },
    ];
    mount(<Files columns={columns} />);
    await settle();
    const trigger = document.querySelector<HTMLButtonElement>('button[aria-label="Size"]');
    if (trigger === null) throw new Error("no sort trigger");
    fire(() => trigger.click());
    await waitFor(() =>
      expect(document.querySelector('[data-sui-live-region="polite"]')?.textContent).toBe(
        "Sorted by Size, ascending",
      ),
    );
  });
});

describe("controls inside rows", () => {
  const tabindex = (name: string): string | null => button(name).getAttribute("tabindex");

  it("keeps only the current row's controls in the tab order", async () => {
    mount(<Files columns={ACTIONS} />);
    await settle();
    await waitFor(() => expect(tabindex("Open bravo")).toBe("-1"));
    expect(tabindex("Open alpha")).toBeNull();

    await focusRow("alpha");
    await realKey("{ArrowDown}");
    await onRow("bravo");
    await waitFor(() => expect(tabindex("Open bravo")).toBeNull());
    expect(tabindex("Open alpha")).toBe("-1");
  });

  it("walks the controls with Tab and the arrows", async () => {
    mount(<Files columns={ACTIONS} />);
    await settle();
    await focusRow("alpha");
    await realKey("{Tab}");
    await onNode(() => button("Open alpha"));

    await focusRow("alpha");
    await realKey("{ArrowRight}");
    await onNode(() => button("Open alpha"));
    await realKey("{ArrowRight}");
    await onNode(() => button("Copy alpha"));
    await realKey("{ArrowLeft}");
    await onNode(() => button("Open alpha"));
    await realKey("{ArrowLeft}");
    await onRow("alpha");

    await realKey("{ArrowRight}");
    await realKey("{ArrowDown}");
    await onRow("bravo");
  });

  it("does not select nor open the row of a clicked button", async () => {
    onPress.mockClear();
    const onValueChange = vi.fn();
    const onAction = vi.fn();
    mount(
      <Files
        columns={ACTIONS}
        selectionMode="single"
        onValueChange={onValueChange}
        onAction={onAction}
      />,
    );
    await settle();
    fire(() => button("Open charlie").click());
    await settle();
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onAction).not.toHaveBeenCalled();
  });

  it("leaves the arrows to a text input", async () => {
    mount(<Files columns={ACTIONS} />);
    await settle();
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Note alpha"]');
    if (input === null) throw new Error("no input");
    fire(() => input.focus());
    input.setSelectionRange(2, 2);
    await realKey("{ArrowLeft}");
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(1);
    await realKey("{ArrowDown}");
    expect(document.activeElement).toBe(input);
  });

  it("goes from an open row to its first button, or else to its first child", async () => {
    const with_ = mount(<Files items={NESTED} columns={ACTIONS} defaultExpanded={["src"]} />);
    await settle();
    await focusRow("src");
    await realKey("{ArrowRight}");
    await onNode(() => button("Open src"));
    with_.unmount();

    mount(<Files items={NESTED} defaultExpanded={["src"]} />);
    await settle();
    await focusRow("src");
    await realKey("{ArrowRight}");
    await onRow("main");
  });
});

describe("table checkboxes", () => {
  const boxes = (): HTMLInputElement[] => [
    ...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ];

  it("selects a row, then all, and shows the mixed state", async () => {
    const onValueChange = vi.fn();
    mount(
      <Files
        selectionMode="multiple"
        selectAllLabel="Select every file"
        onValueChange={onValueChange}
      />,
    );
    await settle();
    const [all, first] = boxes();
    if (all === undefined || first === undefined) throw new Error("no checkbox");
    expect(first.getAttribute("aria-label")).toBe("Alpha");
    expect(first.getAttribute("tabindex")).toBe("-1");

    fire(() => first.click());
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith({ value: ["alpha"] });
    expect(row("alpha").getAttribute("aria-selected")).toBe("true");
    expect(all.indeterminate).toBe(true);

    fire(() => all.click());
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith({
      value: ["alpha", "bravo", "charlie", "delta"],
    });
    expect(all.checked).toBe(true);
    expect(all.indeterminate).toBe(false);

    fire(() => all.click());
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith({ value: [] });
    await waitFor(() => expect(first.getAttribute("tabindex")).toBe("-1"));
  });
});

describe("rows that leave", () => {
  let setItems: (items: readonly Entry[]) => void = () => {};
  let setExpanded: (expanded: readonly string[]) => void = () => {};

  function Live(props: { readonly initial: readonly Entry[] }): ReactNode {
    const [items, keep] = useState(props.initial);
    const [expanded, open] = useState<readonly string[]>(["src"]);
    setItems = keep;
    setExpanded = open;
    return (
      <>
        <Files items={items} expanded={expanded} />
        <button type="button">Elsewhere</button>
      </>
    );
  }

  const without = (value: string): readonly Entry[] => FLAT.filter((item) => item.value !== value);

  it("focuses the row that took the place of a deleted one", async () => {
    mount(<Live initial={FLAT} />);
    await settle();
    await focusRow("bravo");
    fire(() => setItems(without("bravo")));
    await onRow("charlie");
  });

  it("focuses the parent that collapsed", async () => {
    mount(<Live initial={NESTED} />);
    await settle();
    await focusRow("main");
    fire(() => setExpanded([]));
    await onRow("src");
  });

  it("does not pull the focus back once it left the table", async () => {
    mount(<Live initial={FLAT} />);
    await settle();
    await focusRow("bravo");
    fire(() => row("bravo").blur());
    expect(document.activeElement).toBe(document.body);
    fire(() => setItems(without("bravo")));
    await settle();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(document.body);
  });

  it("stays on the same row when the items are sorted again", async () => {
    mount(<Live initial={FLAT} />);
    await settle();
    await focusRow("bravo");
    fire(() => setItems([...FLAT].reverse()));
    await settle();
    await onRow("bravo");
    await realKey("{ArrowDown}");
    await onRow("alpha");
  });
});

describe("a windowed table", () => {
  const MANY: readonly Entry[] = Array.from({ length: 10_000 }, (_, index) => ({
    value: `v${index}`,
    label: `Row ${index}`,
  }));

  const STYLES = `
    .windowed { height: 320px; overflow: auto; }
    .windowed table, .windowed thead { display: block; }
    .windowed tr { display: grid; grid-template-columns: 1fr 1fr; }
    .windowed th, .windowed td { padding: 0; }
    .windowed [data-sui-virtual] { display: block; position: relative; height: var(--sui-virtual-size); }
    .windowed [data-sui-virtual-item] {
      position: absolute; top: 0; inset-inline: 0; height: 32px;
      transform: translateY(var(--sui-virtual-start));
    }
  `;

  const onValueChange = vi.fn();

  async function windowed(): Promise<HTMLElement> {
    const { container } = mount(
      <>
        <style>{STYLES}</style>
        <Files
          className="windowed"
          items={MANY}
          estimateRowSize={32}
          selectionMode="multiple"
          onValueChange={onValueChange}
        />
        <button type="button">After</button>
      </>,
    );
    await settle();
    const root = queryPart(container, "table:root");
    if (root === null) throw new Error("no root");
    await waitFor(() => expect(queryParts(container, "table:row").length).toBeGreaterThan(5));
    return root;
  }

  const current = (): number =>
    Number((document.activeElement as HTMLElement).dataset.value?.slice(1));

  it("renders a few rows and reaches all of them from the keyboard", async () => {
    await windowed();
    expect(queryParts(document.body, "table:row").length).toBeLessThan(60);
    await focusRow("v0");

    await realKey("{End}");
    await onRow("v9999");
    expect(row("v9999").getAttribute("aria-rowindex")).toBe("10001");
    await realKey("{Home}");
    await onRow("v0");

    await realKey("{PageDown}");
    await waitFor(() => expect(current()).toBeGreaterThan(1));
    const from = current();
    await realKey("{ArrowDown}".repeat(10));
    await onRow(`v${from + 10}`);
    expect(queryParts(document.body, "table:row").length).toBeLessThan(60);
  });

  it("selects the whole range and every row", async () => {
    await windowed();
    await focusRow("v0");
    await realKey("{Shift>}{End}{/Shift}");
    await onRow("v9999");
    expect(onValueChange.mock.lastCall?.[0].value).toHaveLength(10_000);

    onValueChange.mockClear();
    await realKey("{Home}");
    await realKey(" ");
    await realKey("{Control>}a{/Control}");
    expect(onValueChange.mock.lastCall?.[0].value).toHaveLength(10_000);
  });

  const scrollToMiddle = async (root: HTMLElement): Promise<void> => {
    await act(async () => {
      root.scrollTop = 160_000;
      await twoFrames();
    });
    await waitFor(() => expect(document.querySelector('tr[data-value="v5000"]')).not.toBeNull());
  };

  const tabStops = (): (string | undefined)[] =>
    [...document.querySelectorAll<HTMLElement>('tr[tabindex="0"]')].map(
      (node) => node.dataset.value,
    );

  it("keeps the current row in the tab order once scrolled out of view", async () => {
    const root = await windowed();
    await focusRow("v0");
    fire(() => button("After").focus());
    await settle();
    await scrollToMiddle(root);
    expect(tabStops()).toEqual(["v0"]);

    await realKey("{Shift>}{Tab}{/Shift}");
    await onRow("v0");
    await act(twoFrames);
    const view = root.getBoundingClientRect();
    const box = row("v0").getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(view.top - 1);
    expect(box.bottom).toBeLessThanOrEqual(view.bottom + 1);
  });

  it("keeps one tab stop when nothing is highlighted", async () => {
    const root = await windowed();
    await scrollToMiddle(root);
    expect(tabStops()).toHaveLength(1);
  });

  it("does not scroll back to the highlighted row once the focus left", async () => {
    const root = await windowed();
    await focusRow("v0");
    fire(() => (document.activeElement as HTMLElement).blur());
    await act(async () => {
      root.scrollTop = 100_000;
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    await settle();
    expect(root.scrollTop).toBe(100_000);
  });
});

describe("a menu in a row", () => {
  it("keeps its arrow keys to itself", async () => {
    const columns: readonly TableColumn<Entry>[] = [
      NAME,
      {
        value: "actions",
        label: "Actions",
        cell: (item) => (
          <Menu
            trigger={<ButtonRoot>{`Actions ${item.value}`}</ButtonRoot>}
            items={[
              { value: "rename", label: "Rename" },
              { value: "remove", label: "Remove" },
            ]}
          />
        ),
      },
    ];
    mount(<Files columns={columns} />);
    await settle();
    await focusRow("alpha");
    await realKey("{ArrowRight}");
    await onNode(() => button("Actions alpha"));
    await realKey("{Enter}");
    await waitFor(() =>
      expect(document.activeElement?.closest('[data-part~="menu:content"]')).not.toBeNull(),
    );

    await realKey("{ArrowDown}");
    await realKey("{ArrowDown}");
    await realKey("{ArrowUp}");
    expect(document.activeElement?.closest('[data-part~="menu:content"]')).not.toBeNull();
    expect(row("alpha").hasAttribute("data-highlighted")).toBe(true);
    expect(row("bravo").hasAttribute("data-highlighted")).toBe(false);
  });
});

describe("table on a gamepad", () => {
  let input: InputSystem | null = null;

  function Capture(): React.ReactNode {
    const system = useInputSystem();
    useEffect(() => {
      input = system;
    }, [system]);
    return null;
  }

  afterEach(() => {
    input = null;
  });

  async function onPad(props: Partial<TableComposedProps<Entry>> = {}): Promise<void> {
    // Firefox shares the real mouse between pages: left moving over the table, it would take the focus driven from the pad.
    mount(
      <NavProvider plugins={[spatialPlugin({ mode: "app", pointerFollowsFocus: false })]}>
        <Capture />
        <Files items={NESTED} columns={ACTIONS} selectionMode="multiple" {...props} />
      </NavProvider>,
    );
    await settle();
    await focusRow("src");
  }

  async function emit(
    intent: "moveUp" | "moveDown" | "moveLeft" | "moveRight" | "select" | "secondary",
  ): Promise<void> {
    fire(() => input?.emit({ intent, source: "gamepad" }));
    await settle();
  }

  const sortTrigger = (): HTMLElement => {
    const node = queryPart(document.body, "table:sort-trigger");
    if (node === null) throw new Error("no sort trigger");
    return node;
  };

  it("moves the rows, expands, then enters the buttons", async () => {
    await onPad();
    await emit("moveDown");
    await onRow("docs");
    await emit("moveUp");
    await onRow("src");

    await emit("moveRight");
    await waitFor(() => expect(row("src").getAttribute("aria-expanded")).toBe("true"));
    await onRow("src");
    await emit("moveRight");
    await onNode(() => button("Open src"));
  });

  it("opens on select and toggles on secondary", async () => {
    const onAction = vi.fn();
    await onPad({ onAction });
    await emit("select");
    expect(onAction.mock.calls).toEqual([[{ value: "src" }]]);
    await emit("secondary");
    expect(row("src").getAttribute("aria-selected")).toBe("true");
    await emit("secondary");
    expect(row("src").getAttribute("aria-selected")).toBe("false");
  });

  it("leaves towards the sort buttons and comes back on the tab stop", async () => {
    await onPad();
    await emit("moveUp");
    await onNode(sortTrigger);
    await emit("moveDown");
    await onRow("src");
  });

  it("leaves the keyboard as it was", async () => {
    await onPad();
    await realKey(" ");
    expect(row("src").getAttribute("aria-selected")).toBe("true");
    await realKey("{Shift>}{ArrowDown}{/Shift}");
    await onRow("docs");
    expect(row("docs").getAttribute("aria-selected")).toBe("true");
    await realKey("{ArrowRight}");
    await waitFor(() => expect(row("docs").getAttribute("aria-expanded")).toBe("true"));
    await realKey("{ArrowRight}");
    await onNode(() => button("Open docs"));
    await realKey("{ArrowLeft}");
    await onRow("docs");
  });
});
