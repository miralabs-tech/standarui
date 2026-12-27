import { afterEach, describe, expect, it, vi } from "vitest";
import {
  RadioGroupItem,
  RadioGroupItemControl,
  RadioGroupItemHiddenInput,
  RadioGroupItemText,
  RadioGroupRoot,
} from "../../../src/components/radio-group/radio-group";
import { type FromOrigin, mountFromOrigin, pad } from "../../pad.harness";
import { realKey, settle, unmountAll } from "../../render-harness";

const VALUES = ["one", "two", "three", "four"];

const STACKED =
  '[data-part~="radio-group:item"] { display: block; position: relative; block-size: 24px; }';

afterEach(() => {
  unmountAll();
});

describe("the d-pad of the gamepad, entering a radio-group where Tab enters", () => {
  function scene(onValueChange: () => void): Promise<FromOrigin> {
    return mountFromOrigin(
      <>
        <style>{STACKED}</style>
        <RadioGroupRoot aria-label="Numbers" defaultValue="three" onValueChange={onValueChange}>
          {VALUES.map((value) => (
            <RadioGroupItem key={value} value={value}>
              <RadioGroupItemHiddenInput />
              <RadioGroupItemControl />
              <RadioGroupItemText>{value}</RadioGroupItemText>
            </RadioGroupItem>
          ))}
        </RadioGroupRoot>
      </>,
    );
  }

  function focused(): string | null | undefined {
    const active = document.activeElement;
    return active instanceof HTMLInputElement ? active.value : active?.textContent;
  }

  function checked(container: HTMLElement): string | undefined {
    return container.querySelector<HTMLInputElement>("input[type=radio]:checked")?.value;
  }

  it("P1: moveDown into the group lands on the checked radio, not the nearest one", async () => {
    await scene(vi.fn());
    await pad("moveDown");
    await settle();
    expect(focused()).toBe("three");
  });

  it("P2: entering the group with the d-pad leaves the checked value alone", async () => {
    const onValueChange = vi.fn();
    const { view } = await scene(onValueChange);
    await pad("moveDown");
    await settle();
    expect(document.activeElement).toBeInstanceOf(HTMLInputElement);
    expect({ checked: checked(view.container), calls: onValueChange.mock.calls }).toEqual({
      checked: "three",
      calls: [],
    });
  });

  it("P3: a moveDown after entering by d-pad checks what it checks after entering by Tab", async () => {
    async function enterThenMove(enter: () => Promise<void>) {
      const onValueChange = vi.fn();
      const { view } = await scene(onValueChange);
      await enter();
      await settle();
      await pad("moveDown");
      await settle();
      const result = { focused: focused(), checked: checked(view.container) };
      unmountAll();
      return result;
    }

    const byTab = await enterThenMove(() => realKey("{Tab}"));
    const byPad = await enterThenMove(() => pad("moveDown"));
    expect(byPad).toEqual(byTab);
  });

  it("K1: a real Tab into the group lands on the checked radio", async () => {
    await scene(vi.fn());
    await realKey("{Tab}");
    expect(focused()).toBe("three");
  });
});
