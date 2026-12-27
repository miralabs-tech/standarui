import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ListboxContent,
  ListboxItem,
  ListboxItemText,
  ListboxRoot,
  type ListboxRootProps,
} from "../../../src/components/listbox/listbox";
import { focusedText, mountFromOrigin, pad } from "../../pad.harness";
import { fire, realKey, settle, unmountAll } from "../../render-harness";

afterEach(() => unmountAll());

const LETTERS = ["A", "B", "C", "D", "E", "F"];

function letters(props: Omit<ListboxRootProps, "children">): React.ReactNode {
  return (
    <ListboxRoot {...props}>
      <ListboxContent aria-label="Letters">
        {LETTERS.map((letter) => (
          <ListboxItem key={letter} value={letter} style={{ width: 80 }}>
            <ListboxItemText>{letter}</ListboxItemText>
          </ListboxItem>
        ))}
      </ListboxContent>
    </ListboxRoot>
  );
}

function selected(container: HTMLElement): (string | null)[] {
  return [...container.querySelectorAll('[aria-selected="true"]')].map((node) => node.textContent);
}

async function enterThenMoveDown(enter: () => Promise<void>): Promise<unknown> {
  const onValueChange = vi.fn();
  const { view } = await mountFromOrigin(letters({ defaultValue: ["E"], onValueChange }));
  await enter();
  await settle();
  await pad("moveDown");
  await settle();
  const result = {
    focus: focusedText(),
    selected: selected(view.container),
    calls: onValueChange.mock.calls,
  };
  unmountAll();
  return result;
}

describe("the d-pad of the gamepad, entering a listbox where Tab enters", () => {
  it("P1 lands on the selected option, not on the nearest one", async () => {
    await mountFromOrigin(letters({ defaultValue: ["E"] }));
    await pad("moveDown");
    await settle();
    expect(focusedText()).toBe("E");
  });

  it("P2 leaves the selection alone on entry", async () => {
    const onValueChange = vi.fn();
    const { view } = await mountFromOrigin(letters({ defaultValue: ["E"], onValueChange }));
    await pad("moveDown");
    await settle();
    expect(document.activeElement?.getAttribute("role")).toBe("option");
    expect({ selected: selected(view.container), calls: onValueChange.mock.calls }).toEqual({
      selected: ["E"],
      calls: [],
    });
  });

  it("P3 selects the same option on the next press as after entering with Tab", async () => {
    const byTab = await enterThenMoveDown(() => realKey("{Tab}"));
    const byPad = await enterThenMoveDown(() => pad("moveDown"));
    expect(byPad).toEqual(byTab);
  });

  it("P4 comes back to the option it left, not to the one it first entered on", async () => {
    const { view, origin } = await mountFromOrigin(letters({}), "before");
    await pad("moveRight");
    await settle();
    await pad("moveDown");
    await settle();
    await pad("moveDown");
    await settle();
    const left = focusedText();
    expect({ left, selected: selected(view.container) }).toEqual({ left: "C", selected: ["C"] });
    await pad("moveLeft");
    await settle();
    expect(document.activeElement).toBe(origin);
    await pad("moveRight");
    await settle();
    expect(focusedText()).toBe(left);
  });

  it("K1 is where a real Tab enters: the selected option", async () => {
    await mountFromOrigin(letters({ defaultValue: ["E"] }));
    await realKey("{Tab}");
    expect(focusedText()).toBe("E");
  });

  it("P5 comes back to the first selected option of a multiple listbox, not to the one it left", async () => {
    const onValueChange = vi.fn();
    const { view, origin } = await mountFromOrigin(
      letters({ selectionMode: "multiple", defaultValue: ["B", "D"], onValueChange }),
      "before",
    );
    await pad("moveRight");
    await settle();
    expect(focusedText()).toBe("B");
    for (let step = 0; step < 3; step += 1) {
      await pad("moveDown");
      await settle();
    }
    expect(focusedText()).toBe("E");
    await pad("moveLeft");
    await settle();
    expect(document.activeElement).toBe(origin);
    await pad("moveRight");
    await settle();
    expect({
      focus: focusedText(),
      selected: selected(view.container),
      calls: onValueChange.mock.calls,
    }).toEqual({ focus: "B", selected: ["B", "D"], calls: [] });
  });

  it("K2 is where a real Tab enters a multiple listbox it had left from another option", async () => {
    const onValueChange = vi.fn();
    const { view, origin } = await mountFromOrigin(
      letters({ selectionMode: "multiple", defaultValue: ["B", "D"], onValueChange }),
      "before",
    );
    await realKey("{Tab}");
    expect(focusedText()).toBe("B");
    for (let step = 0; step < 3; step += 1) await realKey("{ArrowDown}");
    expect(focusedText()).toBe("E");
    fire(() => origin.focus());
    await settle();
    await realKey("{Tab}");
    expect({
      focus: focusedText(),
      selected: selected(view.container),
      calls: onValueChange.mock.calls,
    }).toEqual({ focus: "B", selected: ["B", "D"], calls: [] });
  });
});
