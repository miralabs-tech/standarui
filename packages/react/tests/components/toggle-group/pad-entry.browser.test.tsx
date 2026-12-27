import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ToggleGroupItem,
  ToggleGroupRoot,
} from "../../../src/components/toggle-group/toggle-group";
import { focusedText, mountFromOrigin, pad } from "../../pad.harness";
import { queryParts, realKey, settle, unmountAll } from "../../render-harness";

const cell = { display: "inline-block", width: 80 };
const labels = ["List", "Grid", "Board"];

type OnValueChange = (details: { value: readonly string[] }) => void;

function views(onValueChange: OnValueChange): React.ReactNode {
  return (
    <ToggleGroupRoot aria-label="View" defaultValue={["Board"]} onValueChange={onValueChange}>
      {labels.map((label) => (
        <ToggleGroupItem key={label} value={label} style={cell}>
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroupRoot>
  );
}

function filters(): React.ReactNode {
  return (
    <ToggleGroupRoot aria-label="Filters" multiple>
      {labels.map((label) => (
        <ToggleGroupItem key={label} value={label} style={cell}>
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroupRoot>
  );
}

function checked(container: HTMLElement): readonly (string | null)[] {
  return queryParts(container, "item")
    .filter((item) => item.getAttribute("aria-checked") === "true")
    .map((item) => item.textContent);
}

async function enterThenRight(enter: () => Promise<void>): Promise<unknown> {
  const onValueChange = vi.fn<OnValueChange>();
  const { view } = await mountFromOrigin(views(onValueChange));
  await enter();
  await settle();
  await pad("moveRight");
  await settle();
  const state = {
    focus: focusedText(),
    checked: checked(view.container),
    calls: onValueChange.mock.calls,
  };
  unmountAll();
  return state;
}

afterEach(() => {
  unmountAll();
});

describe("the d-pad of the gamepad, entering a toggle-group where Tab enters", () => {
  it("lands on the selected item, not on the one nearest to where the focus came from", async () => {
    await mountFromOrigin(views(vi.fn()));
    await pad("moveDown");
    await settle();
    expect(focusedText()).toBe("Board");
  });

  it("changes no value by entering alone", async () => {
    const onValueChange = vi.fn<OnValueChange>();
    const { view } = await mountFromOrigin(views(onValueChange));
    await pad("moveDown");
    await settle();
    expect(labels).toContain(focusedText());
    expect({ checked: checked(view.container), calls: onValueChange.mock.calls }).toEqual({
      checked: ["Board"],
      calls: [],
    });
  });

  it("checks and focuses the same after a d-pad entry and moveRight as after a Tab entry", async () => {
    const byTab = await enterThenRight(() => realKey("{Tab}"));
    const byPad = await enterThenRight(() => pad("moveDown"));
    expect(byPad).toEqual(byTab);
  });

  it("comes back to the item it left in a multiple group with nothing selected", async () => {
    const { origin } = await mountFromOrigin(filters());
    await pad("moveDown");
    await pad("moveRight");
    await pad("moveRight");
    expect(focusedText()).toBe("Board");
    await pad("moveUp");
    expect(document.activeElement).toBe(origin);
    await pad("moveDown");
    expect(focusedText()).toBe("Board");
  });

  it("is where a real Tab enters: on the selected item", async () => {
    await mountFromOrigin(views(vi.fn()));
    await realKey("{Tab}");
    expect(focusedText()).toBe("Board");
  });
});
