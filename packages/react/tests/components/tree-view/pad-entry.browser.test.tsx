import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TreeViewContent,
  TreeViewItem,
  TreeViewItemText,
  TreeViewRoot,
} from "../../../src/components/tree-view/tree-view";
import { focusedText, mountFromOrigin, pad } from "../../pad.harness";
import { fire, realKey, settle, unmountAll } from "../../render-harness";

afterEach(() => unmountAll());

describe("the d-pad of the gamepad, entering a tree-view where Tab enters", () => {
  const rows = ["Alpha", "Bravo", "Charlie", "Delta", "Echo"];

  function tree(
    defaultValue: readonly string[],
    onValueChange?: () => void,
    selectionMode?: "multiple",
  ): React.ReactNode {
    return (
      <TreeViewRoot
        label="Files"
        defaultValue={defaultValue}
        onValueChange={onValueChange}
        selectionMode={selectionMode}
      >
        <TreeViewContent>
          {rows.map((label, index) => (
            <TreeViewItem
              key={label}
              value={label}
              level={1}
              position={index + 1}
              size={rows.length}
              style={{ width: 160 }}
            >
              <TreeViewItemText>{label}</TreeViewItemText>
            </TreeViewItem>
          ))}
        </TreeViewContent>
      </TreeViewRoot>
    );
  }

  function selection(container: HTMLElement): (string | null)[] {
    return [...container.querySelectorAll('[aria-selected="true"]')].map((row) => row.textContent);
  }

  it("P1: lands on the selected row, not on the nearest row", async () => {
    await mountFromOrigin(tree(["Echo"]));
    await pad("moveDown");
    await settle();
    expect(focusedText()).toBe("Echo");
  });

  it("P2: entering leaves the selection alone", async () => {
    const onValueChange = vi.fn();
    const { view } = await mountFromOrigin(tree(["Echo"], onValueChange));
    await pad("moveDown");
    await settle();
    expect(document.activeElement?.getAttribute("role")).toBe("treeitem");
    expect({
      selected: selection(view.container),
      calls: onValueChange.mock.calls,
    }).toEqual({ selected: ["Echo"], calls: [] });
  });

  it("P3: one moveUp after entering does the same as after a Tab entry", async () => {
    async function enterThenUp(enter: () => Promise<void>) {
      const { view } = await mountFromOrigin(tree(["Echo"]));
      await enter();
      await settle();
      await pad("moveUp");
      await settle();
      const state = { focus: focusedText(), selected: selection(view.container) };
      unmountAll();
      return state;
    }

    const afterTab = await enterThenUp(() => realKey("{Tab}"));
    const afterPad = await enterThenUp(() => pad("moveDown"));
    expect(afterPad).toEqual(afterTab);
  });

  it("P4: coming back lands on the row that was left, not on the earlier entry row", async () => {
    const { origin } = await mountFromOrigin(tree([]), "before");
    await pad("moveRight");
    await settle();
    expect(focusedText()).toBe("Alpha");
    await pad("moveDown");
    await pad("moveDown");
    await settle();
    expect(focusedText()).toBe("Charlie");
    await pad("moveLeft");
    await settle();
    expect(document.activeElement).toBe(origin);
    await pad("moveRight");
    await settle();
    expect(focusedText()).toBe("Charlie");
  });

  it("K1: a real Tab lands on the selected row", async () => {
    await mountFromOrigin(tree(["Echo"]));
    await realKey("{Tab}");
    await settle();
    expect(focusedText()).toBe("Echo");
  });

  it("P5: comes back to a multiple tree on the row where Tab comes back", async () => {
    async function leaveAndComeBack(
      enter: () => Promise<void>,
      down: () => Promise<void>,
      leave: (origin: HTMLElement) => Promise<void>,
    ) {
      const { view, origin } = await mountFromOrigin(
        tree(["Bravo", "Delta"], undefined, "multiple"),
        "before",
      );
      await enter();
      await settle();
      expect(focusedText()).toBe("Bravo");
      for (let step = 0; step < 3; step += 1) {
        await down();
        await settle();
      }
      expect(focusedText()).toBe("Echo");
      await leave(origin);
      await settle();
      expect(document.activeElement).toBe(origin);
      await enter();
      await settle();
      const state = { focus: focusedText(), selected: selection(view.container) };
      unmountAll();
      return state;
    }

    const afterTab = await leaveAndComeBack(
      () => realKey("{Tab}"),
      () => realKey("{ArrowDown}"),
      async (origin) => fire(() => origin.focus()),
    );
    const afterPad = await leaveAndComeBack(
      () => pad("moveRight"),
      () => pad("moveDown"),
      () => pad("moveLeft"),
    );
    expect(afterPad).toEqual(afterTab);
    expect(afterPad).toEqual({ focus: "Bravo", selected: ["Bravo", "Delta"] });
  });
});
