import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { ButtonRoot } from "../../../src/components/button/button";
import {
  CommandPalette,
  type CommandPaletteEntry,
} from "../../../src/components/command-palette/composed";
import { Dialog } from "../../../src/components/dialog/composed";
import { NavProvider } from "../../../src/nav";
import {
  expectNoAxeViolations,
  fire,
  mount,
  queryPart,
  queryParts,
  realKey,
  settle,
  unmountAll,
  waitFor,
} from "../../render-harness";

declare module "vitest/browser" {
  interface BrowserCommands {
    mouse: (
      steps: readonly { type: "move" | "down" | "up"; x: number; y: number }[],
    ) => Promise<void>;
  }
}

const OPTIONS: readonly CommandPaletteEntry[] = [
  { value: "new", label: "New file" },
  { value: "export", label: "Export report" },
  { value: "theme", label: "Toggle theme" },
];

const GROUPED: readonly CommandPaletteEntry[] = [
  { id: "commands", label: "Commands", options: [{ value: "new", label: "New file" }] },
  {
    id: "files",
    label: "Files",
    options: [{ value: "report", label: "report.pdf", secondaryLabel: "Show in folder" }],
  },
];

const MANY: readonly CommandPaletteEntry[] = Array.from({ length: 30 }, (_, index) => ({
  value: `v${index}`,
  label: `Command ${index}`,
}));

const trigger = <ButtonRoot>Open</ButtonRoot>;

const part = <T extends HTMLElement = HTMLElement>(name: string): T => {
  const node = queryPart<T>(document.body, name);
  if (node === null) throw new Error(`no part "${name}"`);
  return node;
};

const content = () => part("command-palette:content");
const control = () => part<HTMLInputElement>("command-palette:control");
const items = () => queryParts(document.body, "command-palette:item");
const shown = () => queryPart(document.body, "command-palette:content") !== null;
const opener = () => part<HTMLButtonElement>("dialog:trigger");

const item = (label: string): HTMLElement => {
  const node = items().find((candidate) => candidate.textContent === label);
  if (node === undefined) throw new Error(`no item "${label}"`);
  return node;
};

const focusInField = () => waitFor(() => expect(document.activeElement).toBe(control()));

async function open(): Promise<void> {
  fire(() => opener().focus());
  await realKey("{Enter}");
  await focusInField();
}

async function click(node: HTMLElement, times = 1): Promise<void> {
  const box = node.getBoundingClientRect();
  const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const steps = Array.from({ length: times }, () => [
    { type: "down" as const, ...at },
    { type: "up" as const, ...at },
  ]).flat();
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    await commands.mouse(steps);
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  }
  await settle();
}

async function withSheet(css: string, run: () => Promise<void>): Promise<void> {
  const sheet = document.createElement("style");
  sheet.textContent = css;
  document.head.append(sheet);
  try {
    await run();
  } finally {
    sheet.remove();
  }
}

const leaving = (duration: string) => `@keyframes leave { to { opacity: 0 } }
  [data-part~="dialog:content"][data-state="closed"] { animation: leave ${duration} }`;

afterEach(() => {
  unmountAll();
});

describe("command palette in React", () => {
  it("opens from its trigger with the focus in the field, as a dialog", async () => {
    mount(<CommandPalette label="Commands" options={OPTIONS} trigger={trigger} />);
    expect(shown()).toBe(false);
    await open();
    const parts = content().getAttribute("data-part")?.split(" ");
    expect(parts).toContain("dialog:content");
    expect(parts).toContain("command-palette:content");
    expect(content().getAttribute("role")).toBe("dialog");
    expect(content().id).toBe(opener().getAttribute("aria-controls"));
  });

  it("closes on a real Enter, runs once and gives the focus back", async () => {
    const onSelect = vi.fn();
    mount(
      <CommandPalette label="Commands" options={OPTIONS} trigger={trigger} onSelect={onSelect} />,
    );
    await open();
    await realKey("{Enter}");
    await waitFor(() => expect(shown()).toBe(false));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({ value: "new" });
    await waitFor(() => expect(document.activeElement).toBe(opener()));
  });

  it("closes on a real click and runs once", async () => {
    const onSelect = vi.fn();
    mount(
      <CommandPalette label="Commands" options={OPTIONS} trigger={trigger} onSelect={onSelect} />,
    );
    await open();
    await click(item("Export report"));
    await waitFor(() => expect(shown()).toBe(false));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({ value: "export" });
  });

  it("runs once on a real double click while the surface leaves", async () => {
    const onSelect = vi.fn();
    await withSheet(leaving("2s"), async () => {
      mount(
        <CommandPalette label="Commands" options={OPTIONS} trigger={trigger} onSelect={onSelect} />,
      );
      await open();
      await click(item("Export report"), 2);
      expect(content().getAttribute("data-state")).toBe("closed");
      expect(onSelect).toHaveBeenCalledExactlyOnceWith({ value: "export" });
    });
  });

  it("does not fill up again while it leaves, and reopens on an empty query", async () => {
    await withSheet(leaving("0.3s"), async () => {
      mount(<CommandPalette label="Commands" options={OPTIONS} trigger={trigger} />);
      await open();
      await realKey("export");
      await realKey("{Enter}");
      expect(content().getAttribute("data-state")).toBe("closed");
      expect(items().map((node) => node.textContent)).toEqual(["Export report"]);
      await waitFor(() => expect(shown()).toBe(false));
      await open();
      expect(control().value).toBe("");
      expect(items()).toHaveLength(3);
    });
  });

  it("hands the focus to a dialog a command opens", async () => {
    function Scene(): ReactNode {
      const [palette, setPalette] = useState(false);
      const [rename, setRename] = useState(false);
      return (
        <>
          <CommandPalette
            label="Commands"
            options={OPTIONS}
            trigger={trigger}
            open={palette}
            onOpenChange={(details) => setPalette(details.open)}
            onSelect={() => setRename(true)}
          />
          <Dialog
            id="rename"
            open={rename}
            onOpenChange={(details) => setRename(details.open)}
            title="Rename"
          >
            <input aria-label="Name" />
          </Dialog>
        </>
      );
    }
    mount(<Scene />);
    await open();
    await realKey("{Enter}");
    await waitFor(() => expect(shown()).toBe(false));
    const name = () => document.querySelector('[aria-label="Name"]');
    await waitFor(() => expect(document.activeElement).toBe(name()));

    await realKey("{Escape}");
    await waitFor(() => expect(name()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener()));
  });

  for (const provider of [false, true]) {
    const where = provider ? "under a NavProvider" : "without a provider";

    it(`closes on Escape ${where}`, async () => {
      const scene = <CommandPalette label="Commands" options={OPTIONS} trigger={trigger} />;
      mount(provider ? <NavProvider>{scene}</NavProvider> : scene);
      await open();
      await realKey("{Escape}");
      await waitFor(() => expect(shown()).toBe(false));
    });
  }

  it("stays open when a controlled open refuses to close, and runs again", async () => {
    const onSelect = vi.fn();
    const onOpenChange = vi.fn();
    mount(
      <CommandPalette
        label="Commands"
        options={OPTIONS}
        open
        onOpenChange={onOpenChange}
        onSelect={onSelect}
      />,
    );
    await focusInField();
    await realKey("{Enter}");
    await realKey("{Enter}");
    expect(shown()).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenCalledWith({ open: false });
  });

  it("runs a second action on a real Alt+Enter, and nothing where there is none", async () => {
    const onSelect = vi.fn();
    const onSecondarySelect = vi.fn();
    mount(
      <CommandPalette
        label="Commands"
        options={GROUPED}
        trigger={trigger}
        onSelect={onSelect}
        onSecondarySelect={onSecondarySelect}
      />,
    );
    await open();
    await realKey("{Alt>}{Enter}{/Alt}");
    expect(shown()).toBe(true);
    expect(onSecondarySelect).not.toHaveBeenCalled();

    await realKey("{ArrowDown}");
    await realKey("{Alt>}{Enter}{/Alt}");
    await waitFor(() => expect(shown()).toBe(false));
    expect(onSecondarySelect).toHaveBeenCalledExactlyOnceWith({ value: "report" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each([{ closeLabel: undefined }, { closeLabel: "Close" }])(
    "never tabs from the field to a list that scrolls, $closeLabel",
    async ({ closeLabel }) => {
      await withSheet(
        `[data-part~="command-palette:list"] { height: 60px; overflow: auto }`,
        async () => {
          mount(
            <CommandPalette
              label="Commands"
              options={MANY}
              trigger={trigger}
              closeLabel={closeLabel}
              footer={<button type="button">Help</button>}
            />,
          );
          await open();
          const list = part("command-palette:list");
          expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
          const visited: (Element | null)[] = [];
          for (let step = 0; step < 3; step += 1) {
            await realKey("{Tab}");
            visited.push(document.activeElement);
          }
          expect(visited).not.toContain(list);
          if (closeLabel !== undefined) expect(visited[0]).toBe(part("dialog:close-trigger"));
        },
      );
    },
  );

  it("draws the empty message only once the search is over", async () => {
    const view = mount(<CommandPalette label="Commands" options={[]} busy defaultOpen />);
    await settle();
    expect(queryPart(document.body, "command-palette:empty")).toBeNull();
    view.render(<CommandPalette label="Commands" options={[]} defaultOpen />);
    expect(part("command-palette:empty").textContent).toBe("No results");
  });
});

describe("command palette axe", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  const cases = [
    { name: "open with every part", options: GROUPED, busy: false, keys: null },
    { name: "open and empty", options: GROUPED, busy: false, keys: "zzz" },
    { name: "open and busy with no option", options: [], busy: true, keys: null },
  ];

  for (const theme of ["light", "dark"]) {
    for (const { name, options, busy, keys } of cases) {
      it(`passes ${name}, ${theme}`, async () => {
        const { container } = mount(
          <main data-sui-theme={theme}>
            <CommandPalette
              label="Commands"
              options={options}
              busy={busy}
              defaultOpen
              closeLabel="Close"
              footer="Alt+Enter to show in folder"
              parts={{ portal: { disabled: true } }}
            />
          </main>,
        );
        await focusInField();
        if (keys !== null) await realKey(keys);
        expect(shown()).toBe(true);
        await expectNoAxeViolations(container);
      });
    }
  }
});
