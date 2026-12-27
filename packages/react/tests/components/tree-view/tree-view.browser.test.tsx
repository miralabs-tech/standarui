import { useEffect, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PopoverContent,
  PopoverPortal,
  PopoverPositioner,
  PopoverRoot,
} from "../../../src/components/popover";
import { TreeView, type TreeViewEntry } from "../../../src/components/tree-view/composed";
import {
  TreeViewContent,
  TreeViewItem,
  TreeViewItemIndicator,
  TreeViewItemText,
  TreeViewLabel,
  TreeViewRoot,
} from "../../../src/components/tree-view/tree-view";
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
  unmountAll,
  waitFor,
} from "../../render-harness";

afterEach(() => unmountAll());

const FILES: readonly TreeViewEntry[] = [
  { value: "src", label: "src", children: [{ value: "main", label: "main.ts" }] },
  { value: "readme", label: "README.md" },
];

const row = (container: HTMLElement, value: string): HTMLElement => {
  const node = container.querySelector<HTMLElement>(`[data-value="${value}"]`);
  if (node === null) throw new Error(`no row for "${value}"`);
  return node;
};

const press = (node: HTMLElement, key: string): void => {
  fire(() => {
    node.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
};

describe("tree-view in React", () => {
  it("renders every part under its own token", async () => {
    const { container } = mount(
      <TreeViewRoot>
        <TreeViewLabel>Files</TreeViewLabel>
        <TreeViewContent>
          <TreeViewItem value="src" level={1} position={1} size={1} expanded={false}>
            <TreeViewItemIndicator />
            <TreeViewItemText>src</TreeViewItemText>
          </TreeViewItem>
        </TreeViewContent>
      </TreeViewRoot>,
    );
    await settle();

    expect(queryPart(container, "label")?.textContent).toBe("Files");
    expect(queryPart(container, "content")?.getAttribute("role")).toBe("tree");
    expect(queryPart(container, "item")?.getAttribute("role")).toBe("treeitem");
    expect(queryPart(container, "item-text")?.textContent).toBe("src");
    const indicator = queryPart(container, "item-indicator");
    expect(indicator?.getAttribute("aria-hidden")).toBe("true");
    expect(indicator?.hasAttribute("data-branch")).toBe(true);
    expect(indicator?.hasAttribute("data-expanded")).toBe(false);
    expect(container.querySelectorAll("[data-scroll-edge]")).toHaveLength(2);
  });

  it("leaves the keys and clicks of a control in a row, or portalled from it, alone", async () => {
    const onAction = vi.fn();
    const onValueChange = vi.fn();
    const { container } = mount(
      <TreeViewRoot label="Files" onAction={onAction} onValueChange={onValueChange}>
        <TreeViewContent>
          <TreeViewItem value="src" level={1} position={1} size={1}>
            <TreeViewItemText>src</TreeViewItemText>
            <button type="button" data-inner="">
              more
            </button>
            <PopoverRoot defaultOpen>
              <PopoverPortal>
                <PopoverPositioner>
                  <PopoverContent>
                    <input aria-label="Name" />
                  </PopoverContent>
                </PopoverPositioner>
              </PopoverPortal>
            </PopoverRoot>
          </TreeViewItem>
        </TreeViewContent>
      </TreeViewRoot>,
    );
    await settle();
    const field = document.querySelector('input[aria-label="Name"]') as HTMLInputElement;
    const button = container.querySelector("[data-inner]") as HTMLButtonElement;

    const taken: string[] = [];
    for (const node of [field, button]) {
      for (const key of ["a", " ", "Enter", "ArrowDown", "Home"]) {
        const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
        fire(() => {
          node.dispatchEvent(event);
        });
        if (event.defaultPrevented) taken.push(key);
      }
      fire(() => {
        node.dispatchEvent(
          new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true }),
        );
      });
      fire(() => node.click());
    }

    expect(taken).toEqual([]);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onAction).not.toHaveBeenCalled();
  });

  it("renders the composed tree and opens a branch", async () => {
    const { container } = mount(<TreeView label="Files" items={FILES} />);
    await settle();

    expect(queryParts(container, "item")).toHaveLength(2);
    expect(queryParts(container, "item-indicator")).toHaveLength(2);

    fire(() => row(container, "src").click());
    await settle();
    expect(queryParts(container, "item")).toHaveLength(3);
    expect(row(container, "main").getAttribute("aria-level")).toBe("2");
    expect(row(container, "src").getAttribute("aria-expanded")).toBe("true");
  });

  it("loads a branch on expand, with a note announced meanwhile", async () => {
    let load: () => void = () => {};
    function Lazy(): React.ReactNode {
      const [children, setChildren] = useState<readonly TreeViewEntry[]>([]);
      const [busy, setBusy] = useState(false);
      load = () => {
        setChildren([{ value: "a", label: "a.ts" }]);
        setBusy(false);
      };
      return (
        <TreeView
          label="Files"
          items={[{ value: "lib", label: "lib", children, busy, note: "Loading lib" }]}
          onExpandedChange={({ expanded }) => setBusy(expanded.includes("lib"))}
        />
      );
    }
    const { container } = mount(<Lazy />);
    await settle();
    fire(() => row(container, "lib").focus());
    press(row(container, "lib"), "ArrowRight");
    await settle();

    const note = queryPart(container, "note");
    expect(note?.textContent).toBe("Loading lib");
    expect(row(container, "lib").getAttribute("aria-busy")).toBe("true");
    expect(row(container, "lib").getAttribute("aria-describedby")).toBe(note?.id);
    await waitFor(() =>
      expect(document.querySelector('[data-sui-live-region="polite"]')?.textContent).toBe(
        "Loading lib",
      ),
    );

    fire(() => load());
    await settle();
    expect(queryPart(container, "note")).toBeNull();
    expect(row(container, "lib").hasAttribute("aria-busy")).toBe(false);
    expect(row(container, "a").getAttribute("aria-level")).toBe("2");
  });

  it("leaves a controlled `expanded` and `value` to their owner", async () => {
    const onExpandedChange = vi.fn();
    const onValueChange = vi.fn();
    const { container, render } = mount(
      <TreeView
        label="Files"
        items={FILES}
        expanded={[]}
        value={[]}
        onExpandedChange={onExpandedChange}
        onValueChange={onValueChange}
      />,
    );
    await settle();

    fire(() => row(container, "src").click());
    await settle();
    expect(onExpandedChange).toHaveBeenLastCalledWith({ expanded: ["src"] });
    expect(onValueChange).toHaveBeenLastCalledWith({ value: ["src"] });
    expect(queryParts(container, "item")).toHaveLength(2);
    expect(row(container, "src").getAttribute("aria-selected")).toBe("false");

    render(<TreeView label="Files" items={FILES} expanded={["src"]} value={["main"]} />);
    await settle();
    expect(row(container, "main").getAttribute("aria-selected")).toBe("true");
  });

  it("lets a consumer's own handler veto the machine's", async () => {
    const onAction = vi.fn();
    const { container } = mount(
      <TreeView
        label="Files"
        items={FILES}
        onAction={onAction}
        parts={{ item: { onClick: (event) => event.preventDefault() } }}
      />,
    );
    await settle();

    fire(() => row(container, "src").click());
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(queryParts(container, "item")).toHaveLength(2);
  });

  it("moves the focus to the neighbour when the focused row is removed", async () => {
    const { container, render } = mount(<TreeView label="Files" items={FILES} />);
    await settle();
    fire(() => row(container, "src").focus());
    await settle();

    render(<TreeView label="Files" items={FILES.slice(1)} />);
    await settle();

    expect(document.activeElement).toBe(row(container, "readme"));
  });

  it("leaves the focus alone when the row is removed after the user has left", async () => {
    const { container, render } = mount(<TreeView label="Files" items={FILES} />);
    await settle();
    fire(() => row(container, "src").focus());
    await settle();
    fire(() => row(container, "src").blur());
    await settle();

    render(<TreeView label="Files" items={FILES.slice(1)} />);
    await settle();

    expect(document.activeElement).toBe(document.body);
    expect(row(container, "readme").hasAttribute("data-highlighted")).toBe(true);
  });

  it("passes axe in both modes", async () => {
    const single = mount(
      <TreeView
        label="Files"
        items={[...FILES, { value: "tmp", label: "tmp", children: [], note: "Empty folder" }]}
        defaultExpanded={["src", "tmp"]}
        defaultValue={["main"]}
      />,
    );
    await settle();
    await expectNoAxeViolations(single.container);

    const multiple = mount(
      <TreeView
        label="Files"
        items={FILES}
        selectionMode="multiple"
        defaultExpanded={["src"]}
        defaultValue={["main", "readme"]}
      />,
    );
    await settle();
    await expectNoAxeViolations(multiple.container);
  });
});

describe("tree-view in React, on a d-pad", () => {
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

  it("moves inside the tree, then leaves it when there is nothing left to do", async () => {
    const { container } = mount(
      <NavProvider plugins={[spatialPlugin()]}>
        <Capture />
        <div style={{ display: "flex", gap: 40, alignItems: "flex-start" }}>
          <div style={{ width: 200 }}>
            <TreeView label="Files" items={FILES} />
          </div>
          <button type="button" style={{ height: 120 }}>
            Outside
          </button>
        </div>
      </NavProvider>,
    );
    await settle();
    fire(() => row(container, "src").focus());
    const emit = async (intent: "moveRight" | "moveDown"): Promise<void> => {
      fire(() => input?.emit({ intent, source: "gamepad" }));
      await settle();
    };

    await emit("moveRight");
    expect(row(container, "src").getAttribute("aria-expanded")).toBe("true");
    await emit("moveRight");
    expect(document.activeElement).toBe(row(container, "main"));
    await emit("moveRight");
    expect(document.activeElement?.textContent).toBe("Outside");
  });
});

describe("tree-view rows and the focus of what they render", () => {
  it("ignores the focus of a surface portalled from a row, not that of a control in it", async () => {
    const { container } = mount(
      <TreeViewRoot label="Files">
        <TreeViewContent>
          <TreeViewItem value="src" level={1} position={1} size={1}>
            <TreeViewItemText>src</TreeViewItemText>
            <button type="button" data-inner="">
              more
            </button>
            <PopoverRoot defaultOpen autoFocus={false}>
              <PopoverPortal>
                <PopoverPositioner>
                  <PopoverContent>
                    <input aria-label="Name" />
                  </PopoverContent>
                </PopoverPositioner>
              </PopoverPortal>
            </PopoverRoot>
          </TreeViewItem>
        </TreeViewContent>
      </TreeViewRoot>,
    );
    await settle();

    fire(() => (document.querySelector('input[aria-label="Name"]') as HTMLElement).focus());
    await settle();
    expect(row(container, "src").hasAttribute("data-highlighted")).toBe(false);

    fire(() => (container.querySelector("[data-inner]") as HTMLElement).focus());
    await settle();
    expect(row(container, "src").hasAttribute("data-highlighted")).toBe(true);
  });
});
