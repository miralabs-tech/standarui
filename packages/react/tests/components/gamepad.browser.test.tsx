/**
 * The half of the Phase 4 exit criterion the component tests never touched: a
 * form driven by a gamepad. Every other test here drives the keyboard, where the
 * browser turns Enter into a click and hides whether the intent layer works at
 * all.
 *
 * The pad's A arrives as a `select` intent with no native click behind it. If
 * nothing claims it, the input system activates the focused element — so these
 * components are exercised exactly as a pad would exercise them, without any of
 * them knowing a pad exists (CDC D9).
 */

import { useEffect, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { ButtonRoot } from "../../src/components/button/button";
import {
  CheckboxControl,
  CheckboxHiddenInput,
  CheckboxLabel,
  CheckboxRoot,
} from "../../src/components/checkbox/checkbox";
import {
  CheckboxGroupLabel,
  CheckboxGroupRoot,
} from "../../src/components/checkbox-group/checkbox-group";
import {
  RadioGroupItem,
  RadioGroupItemHiddenInput,
  RadioGroupItemText,
  RadioGroupLabel,
  RadioGroupRoot,
} from "../../src/components/radio-group/radio-group";
import {
  SwitchControl,
  SwitchHiddenInput,
  SwitchLabel,
  SwitchRoot,
} from "../../src/components/switch/switch";
import { TabsList, TabsRoot, TabsTrigger } from "../../src/components/tabs/tabs";
import { ToggleGroup } from "../../src/components/toggle-group/composed";
import {
  ToggleGroupItem,
  ToggleGroupLabel,
  ToggleGroupRoot,
} from "../../src/components/toggle-group/toggle-group";
import { ToolbarItem, ToolbarRoot } from "../../src/components/toolbar/toolbar";
import type { InputSystem } from "../../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../../src/nav";
import { focusedText, mountFromOrigin, pad, padScene } from "../pad.harness";
import { fire, mount, queryPart, queryParts, realKey, settle, unmountAll } from "../render-harness";

declare module "vitest/browser" {
  interface BrowserCommands {
    mouse: (
      steps: readonly { type: "move" | "down" | "up"; x: number; y: number }[],
    ) => Promise<void>;
  }
}

let input: InputSystem | null = null;

function Capture(): React.ReactNode {
  const system = useInputSystem();
  useEffect(() => {
    input = system;
  }, [system]);
  return null;
}

function withPad(children: React.ReactNode): React.ReactNode {
  return (
    <NavProvider>
      <Capture />
      {children}
    </NavProvider>
  );
}

/** What the gamepad engine publishes when A goes down. */
function pressA(): void {
  fire(() => {
    input?.emit({ intent: "select", source: "gamepad" });
  });
}

function focus(container: HTMLElement, part: string): HTMLElement {
  const node = queryPart(container, part);
  if (node === null) throw new Error(`no part "${part}"`);
  fire(() => node.focus());
  return node;
}

afterEach(() => {
  unmountAll();
  input = null;
});

describe("the gamepad's A, on the T1a controls", () => {
  it("presses a button", async () => {
    const onPress = vi.fn();
    const { container } = mount(withPad(<ButtonRoot onPress={onPress}>Save</ButtonRoot>));
    await settle();

    focus(container, "root");
    pressA();

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("toggles a checkbox", async () => {
    const onCheckedChange = vi.fn();
    const { container } = mount(
      withPad(
        <CheckboxRoot onCheckedChange={onCheckedChange}>
          <CheckboxHiddenInput />
          <CheckboxControl />
          <CheckboxLabel>Terms</CheckboxLabel>
        </CheckboxRoot>,
      ),
    );
    await settle();

    focus(container, "hidden-input");
    pressA();

    expect(onCheckedChange).toHaveBeenCalledWith({ checked: true });
  });

  it("checks a box in a group, and clears the group from its summary", async () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      withPad(
        <CheckboxGroupRoot defaultValue={["mail"]} onValueChange={onValueChange}>
          <CheckboxGroupLabel>Alerts</CheckboxGroupLabel>
          <CheckboxRoot>
            <CheckboxHiddenInput />
            <CheckboxLabel>All</CheckboxLabel>
          </CheckboxRoot>
          <CheckboxRoot value="mail">
            <CheckboxHiddenInput />
            <CheckboxLabel>Mail</CheckboxLabel>
          </CheckboxRoot>
          <CheckboxRoot value="sms">
            <CheckboxHiddenInput />
            <CheckboxLabel>SMS</CheckboxLabel>
          </CheckboxRoot>
        </CheckboxGroupRoot>,
      ),
    );
    await settle();
    const inputs = queryParts(container, "hidden-input");

    fire(() => inputs[2]?.focus());
    pressA();
    expect(onValueChange).toHaveBeenLastCalledWith({ value: ["mail", "sms"] });

    // The summary is a checkbox like the others, so A reaches it the same way.
    fire(() => inputs[0]?.focus());
    pressA();
    expect(onValueChange).toHaveBeenLastCalledWith({ value: [] });
  });

  it("flips a switch", async () => {
    const onCheckedChange = vi.fn();
    const { container } = mount(
      withPad(
        <SwitchRoot onCheckedChange={onCheckedChange}>
          <SwitchHiddenInput />
          <SwitchLabel>Wi-Fi</SwitchLabel>
          <SwitchControl />
        </SwitchRoot>,
      ),
    );
    await settle();

    focus(container, "hidden-input");
    pressA();

    expect(onCheckedChange).toHaveBeenCalledWith({ checked: true });
  });

  it("chooses a radio", async () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      withPad(
        <RadioGroupRoot onValueChange={onValueChange}>
          <RadioGroupLabel>Size</RadioGroupLabel>
          <RadioGroupItem value="small">
            <RadioGroupItemHiddenInput />
            <RadioGroupItemText>Small</RadioGroupItemText>
          </RadioGroupItem>
        </RadioGroupRoot>,
      ),
    );
    await settle();

    focus(container, "item-hidden-input");
    pressA();

    expect(onValueChange).toHaveBeenCalledWith({ value: "small" });
  });

  it("picks a segment", async () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      withPad(
        <ToggleGroupRoot onValueChange={onValueChange}>
          <ToggleGroupLabel>Range</ToggleGroupLabel>
          <ToggleGroupItem value="day">Day</ToggleGroupItem>
          <ToggleGroupItem value="week">Week</ToggleGroupItem>
        </ToggleGroupRoot>,
      ),
    );
    await settle();

    focus(container, "item");
    pressA();

    expect(onValueChange).toHaveBeenCalledWith({ value: ["day"] });
  });

  it("picks a segment of the composed group, whose root sits inside a frame", async () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      withPad(
        <ToggleGroup
          aria-label="Range"
          onValueChange={onValueChange}
          options={[
            { value: "day", label: "Day" },
            { value: "week", label: "Week" },
          ]}
        />,
      ),
    );
    await settle();
    expect(queryPart(container, "frame")).not.toBeNull();

    focus(container, "item");
    pressA();

    expect(onValueChange).toHaveBeenCalledWith({ value: ["day"] });
  });

  it("fires once, not twice, when the keyboard produces the same intent", async () => {
    const onPress = vi.fn();
    const { container } = mount(withPad(<ButtonRoot onPress={onPress}>Save</ButtonRoot>));
    await settle();
    const button = focus(container, "root");

    // Enter on a real button: the browser clicks it, and the keydown also
    // reaches the input system as a `select`. Exactly one activation must come
    // out of that.
    fire(() => {
      button.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      button.click();
    });

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not activate a control that lost the focus", async () => {
    const onPress = vi.fn();
    function Two(): React.ReactNode {
      const [, force] = useState(0);
      return (
        <>
          <ButtonRoot onPress={onPress}>Save</ButtonRoot>
          <ButtonRoot onPress={() => force((count) => count + 1)}>Other</ButtonRoot>
        </>
      );
    }
    const { container } = mount(withPad(<Two />));
    await settle();

    const buttons = queryParts(container, "root");
    fire(() => buttons[1]?.focus());
    pressA();

    expect(onPress).not.toHaveBeenCalled();
  });
});

const spatial = [spatialPlugin({ mode: "app" })];

describe("the gamepad's d-pad, through a visually hidden input", () => {
  function pad(intent: "moveDown" | "moveUp"): void {
    fire(() => {
      input?.emit({ intent, source: "gamepad" });
    });
  }

  function lands(container: HTMLElement, part: string): boolean {
    const node = queryPart(container, part);
    return node !== null && document.activeElement === node;
  }

  function frames(count: number): Promise<void> {
    return new Promise((resolve) => {
      const step = (left: number): void => {
        if (left === 0) resolve();
        else requestAnimationFrame(() => step(left - 1));
      };
      step(count);
    });
  }

  function scene(control: React.ReactNode): React.ReactNode {
    return (
      <NavProvider plugins={spatial}>
        <Capture />
        <div>
          <ButtonRoot data-testid="before">Before</ButtonRoot>
        </div>
        <div>{control}</div>
        <div>
          <ButtonRoot data-testid="after">After</ButtonRoot>
        </div>
      </NavProvider>
    );
  }

  async function crossing(control: React.ReactNode, part: string): Promise<void> {
    const { container } = mount(scene(control));
    await settle();
    const before = container.querySelector<HTMLElement>('[data-testid="before"]');
    const after = container.querySelector<HTMLElement>('[data-testid="after"]');
    if (before === null || after === null) throw new Error("no bookend");

    if (!document.hasFocus()) window.focus();
    fire(() => before.focus());
    await settle();
    expect(document.activeElement).toBe(before);
    pad("moveDown");
    await frames(2);
    expect(lands(container, part)).toBe(true);

    fire(() => after.focus());
    await settle();
    expect(document.activeElement).toBe(after);
    pad("moveUp");
    await frames(2);
    expect(lands(container, part)).toBe(true);
  }

  it("keeps the crossing when the mouse rests where the scene will mount", async () => {
    const control = (
      <RadioGroupRoot>
        <RadioGroupItem value="small">
          <RadioGroupItemHiddenInput />
          <RadioGroupItemText>Small</RadioGroupItemText>
        </RadioGroupItem>
      </RadioGroupRoot>
    );
    const ghost = mount(scene(control));
    await settle();
    const box = ghost.container.querySelector('[data-testid="before"]')?.getBoundingClientRect();
    if (box === undefined) throw new Error("no ghost bookend");
    unmountAll();
    await commands.mouse([{ type: "move", x: box.x + box.width / 2, y: box.y + box.height / 2 }]);
    await frames(1);

    await crossing(control, "item-hidden-input");
  });

  it("enters a radio group from both sides", async () => {
    await crossing(
      <RadioGroupRoot>
        <RadioGroupItem value="small">
          <RadioGroupItemHiddenInput />
          <RadioGroupItemText>Small</RadioGroupItemText>
        </RadioGroupItem>
      </RadioGroupRoot>,
      "item-hidden-input",
    );
  });

  it("enters a toggle group, with its frame or without, from both sides", async () => {
    await crossing(
      <ToggleGroupRoot aria-label="Range">
        <ToggleGroupItem value="day">Day</ToggleGroupItem>
        <ToggleGroupItem value="week">Week</ToggleGroupItem>
      </ToggleGroupRoot>,
      "item",
    );
    unmountAll();
    await crossing(
      <ToggleGroup
        aria-label="Range"
        options={[
          { value: "day", label: "Day" },
          { value: "week", label: "Week" },
        ]}
      />,
      "item",
    );
  });

  it("moves along the segments of a toggle group, with its frame or without, and checks each one it lands on", async () => {
    const options = [
      { value: "day", label: "Day" },
      { value: "week", label: "Week" },
      { value: "month", label: "Month" },
    ];
    const trees = [
      <ToggleGroupRoot key="parts" aria-label="Range">
        {options.map((option) => (
          <ToggleGroupItem key={option.value} value={option.value}>
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroupRoot>,
      <ToggleGroup key="framed" aria-label="Range" options={options} />,
    ];
    const reached: string[][] = [];
    for (const tree of trees) {
      const { container } = mount(scene(tree));
      await settle();
      const items = queryParts(container, "item");
      if (!document.hasFocus()) window.focus();
      fire(() => items[0]?.focus());
      await settle();
      const path: string[] = [];
      for (const intent of ["moveRight", "moveRight", "moveLeft"] as const) {
        fire(() => {
          input?.emit({ intent, source: "gamepad" });
        });
        await frames(2);
        const landed = document.activeElement;
        path.push(`${landed?.getAttribute("data-value")}:${landed?.getAttribute("data-state")}`);
      }
      reached.push(path);
      unmountAll();
    }

    expect(reached[1]).toEqual(reached[0]);
    expect(reached[1]).toEqual(["week:on", "month:on", "week:on"]);
  });

  it("checks with the real arrows of a toggle group, and leaves it at the end", async () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      scene(
        <div style={{ display: "flex", gap: 16 }}>
          <ToggleGroupRoot aria-label="Range" defaultValue={["day"]} onValueChange={onValueChange}>
            <ToggleGroupItem value="day">Day</ToggleGroupItem>
            <ToggleGroupItem value="week">Week</ToggleGroupItem>
          </ToggleGroupRoot>
          <ButtonRoot data-testid="beside">Beside</ButtonRoot>
        </div>,
      ),
    );
    await settle();
    const items = queryParts(container, "item");
    if (!document.hasFocus()) window.focus();
    fire(() => items[0]?.focus());
    await settle();

    await realKey("{ArrowRight}");
    await frames(2);
    expect(document.activeElement).toBe(items[1]);
    expect(onValueChange).toHaveBeenLastCalledWith({ value: ["week"] });

    await realKey("{ArrowRight}");
    await frames(2);
    expect(document.activeElement).toBe(container.querySelector('[data-testid="beside"]'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("enters a checkbox from both sides", async () => {
    await crossing(
      <CheckboxRoot>
        <CheckboxHiddenInput />
        <CheckboxControl />
        <CheckboxLabel>Terms</CheckboxLabel>
      </CheckboxRoot>,
      "hidden-input",
    );
  });

  it("enters a switch from both sides", async () => {
    await crossing(
      <SwitchRoot>
        <SwitchHiddenInput />
        <SwitchControl />
        <SwitchLabel>Wi-Fi</SwitchLabel>
      </SwitchRoot>,
      "hidden-input",
    );
  });
});

describe("the d-pad of the gamepad, entering a bar where Tab enters", () => {
  const cell = { display: "inline-block", width: 80 };
  const pages = ["Home", "Search", "Library", "Profile"];
  const plain = ["One", "Two", "Three", "Four"];

  function links(current: string, trailing?: React.ReactNode): React.ReactNode {
    return (
      <ToolbarRoot label="Sections">
        {pages.map((page) => (
          <ToolbarItem
            key={page}
            value={page}
            style={cell}
            render={
              <a href={`#${page}`} aria-current={current === page ? "page" : undefined}>
                {page}
              </a>
            }
          />
        ))}
        {trailing}
      </ToolbarRoot>
    );
  }

  function inHeader(bar: React.ReactNode): React.ReactNode {
    return <header data-snav="container">{bar}</header>;
  }

  const help = (
    <button type="button" style={cell}>
      Help
    </button>
  );

  function controlledTabs(value: string, onValueChange: () => void): React.ReactNode {
    return (
      <TabsRoot activationMode="automatic" value={value} onValueChange={onValueChange}>
        <TabsList aria-label="Numbers">
          {["One", "Two", "Three"].map((label) => (
            <TabsTrigger key={label} value={label} style={cell}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </TabsRoot>
    );
  }

  function buttons(): React.ReactNode {
    return (
      <ToolbarRoot label="Actions">
        {plain.map((label) => (
          <ToolbarItem key={label} value={label} style={cell}>
            {label}
          </ToolbarItem>
        ))}
      </ToolbarRoot>
    );
  }

  function tabs(
    onValueChange: () => void,
    activationMode: "automatic" | "manual" = "automatic",
  ): React.ReactNode {
    return (
      <TabsRoot activationMode={activationMode} defaultValue="Three" onValueChange={onValueChange}>
        <TabsList aria-label="Numbers">
          {["One", "Two", "Three"].map((label) => (
            <TabsTrigger key={label} value={label} style={cell}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </TabsRoot>
    );
  }

  async function reach(container: HTMLElement, label: string): Promise<void> {
    const target = queryParts(container, "item").find((item) => item.textContent === label);
    if (target === undefined) throw new Error(`no item "${label}"`);
    for (let step = 0; step < 4 && document.activeElement !== target; step += 1) {
      const from = document.activeElement?.getBoundingClientRect().x ?? 0;
      await pad(from < target.getBoundingClientRect().x ? "moveRight" : "moveLeft");
    }
    expect(focusedText()).toBe(label);
  }

  it("lands on the current page of a toolbar", async () => {
    await mountFromOrigin(links("Library"));
    await pad("moveDown");
    expect(focusedText()).toBe("Library");
  });

  it("lands on the new current page of a toolbar it had left from another item", async () => {
    const { view, origin } = await mountFromOrigin(links("Library"));
    await pad("moveDown");
    await reach(view.container, "Search");
    await pad("moveUp");
    expect(document.activeElement).toBe(origin);

    view.render(padScene(links("Profile")));
    await settle();
    await pad("moveDown");
    expect(focusedText()).toBe("Profile");
  });

  it("lands on the selected tab and leaves the selection alone", async () => {
    const onValueChange = vi.fn();
    const { view } = await mountFromOrigin(tabs(onValueChange));
    await pad("moveDown");
    await settle();
    expect({
      focus: focusedText(),
      selected: view.container.querySelector('[aria-selected="true"]')?.textContent,
      calls: onValueChange.mock.calls,
    }).toEqual({ focus: "Three", selected: "Three", calls: [] });
  });

  it("lands on the nearest item of a toolbar with no current page, never visited", async () => {
    await mountFromOrigin(buttons(), "above-end");
    await pad("moveDown");
    expect(focusedText()).toBe("Four");
  });

  it("lands on the item it left in a toolbar with no current page", async () => {
    const { view, origin } = await mountFromOrigin(buttons());
    await pad("moveDown");
    await reach(view.container, "Three");
    await pad("moveUp");
    expect(document.activeElement).toBe(origin);
    await pad("moveDown");
    expect(focusedText()).toBe("Three");
  });

  it("is where Tab enters a toolbar with a current page", async () => {
    await mountFromOrigin(links("Library"));
    await realKey("{Tab}");
    expect(focusedText()).toBe("Library");
  });

  it("is where Tab enters a toolbar whose page changed while the focus was outside", async () => {
    const { view, origin } = await mountFromOrigin(links("Library"));
    await realKey("{Tab}");
    await realKey("{ArrowLeft}");
    expect(focusedText()).toBe("Search");
    await realKey("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(origin);

    view.render(padScene(links("Profile")));
    await settle();
    await realKey("{Tab}");
    expect(focusedText()).toBe("Profile");
  });

  it("is where Tab enters a tab list, and the selection stays", async () => {
    const onValueChange = vi.fn();
    const { view } = await mountFromOrigin(tabs(onValueChange));
    await realKey("{Tab}");
    expect({
      focus: focusedText(),
      selected: view.container.querySelector('[aria-selected="true"]')?.textContent,
      calls: onValueChange.mock.calls,
    }).toEqual({ focus: "Three", selected: "Three", calls: [] });
  });

  it("lands on the item it left in a toolbar whose page did not change", async () => {
    const { view, origin } = await mountFromOrigin(links("Library"));
    await pad("moveDown");
    await reach(view.container, "Search");
    await pad("moveUp");
    expect(document.activeElement).toBe(origin);
    await pad("moveDown");
    expect(focusedText()).toBe("Search");
  });

  it("is where Tab enters a toolbar whose page did not change", async () => {
    const { origin } = await mountFromOrigin(links("Library"));
    await realKey("{Tab}");
    await realKey("{ArrowLeft}");
    expect(focusedText()).toBe("Search");
    await realKey("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(origin);
    await realKey("{Tab}");
    expect(focusedText()).toBe("Search");
  });

  it("lands on the new current page of a toolbar inside a parent zone it had left", async () => {
    const { view, origin } = await mountFromOrigin(inHeader(links("Library")));
    await pad("moveDown");
    await reach(view.container, "Search");
    await pad("moveUp");
    expect(document.activeElement).toBe(origin);

    view.render(padScene(inHeader(links("Profile"))));
    await settle();
    await pad("moveDown");
    expect(focusedText()).toBe("Profile");
  });

  it("is where Tab enters a toolbar inside a parent zone whose page changed outside", async () => {
    const { view, origin } = await mountFromOrigin(inHeader(links("Library")));
    await realKey("{Tab}");
    await realKey("{ArrowLeft}");
    expect(focusedText()).toBe("Search");
    await realKey("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(origin);

    view.render(padScene(inHeader(links("Profile"))));
    await settle();
    await realKey("{Tab}");
    expect(focusedText()).toBe("Profile");
  });

  it("lands on the selected tab inside a parent zone after its value changed outside", async () => {
    const onValueChange = vi.fn();
    const { view, origin } = await mountFromOrigin(
      inHeader(controlledTabs("Three", onValueChange)),
    );
    await pad("moveDown");
    expect(focusedText()).toBe("Three");
    await pad("moveUp");
    expect(document.activeElement).toBe(origin);

    view.render(padScene(inHeader(controlledTabs("One", onValueChange))));
    await settle();
    await pad("moveDown");
    await settle();
    expect({
      focus: focusedText(),
      selected: view.container.querySelector('[aria-selected="true"]')?.textContent,
      calls: onValueChange.mock.calls,
    }).toEqual({ focus: "One", selected: "One", calls: [] });
  });

  it("is where Tab enters a tab list inside a parent zone after its value changed outside", async () => {
    const onValueChange = vi.fn();
    const { view, origin } = await mountFromOrigin(
      inHeader(controlledTabs("Three", onValueChange)),
    );
    await realKey("{Tab}");
    expect(focusedText()).toBe("Three");
    fire(() => origin.focus());
    await settle();
    expect(document.activeElement).toBe(origin);

    view.render(padScene(inHeader(controlledTabs("One", onValueChange))));
    await settle();
    await realKey("{Tab}");
    expect({
      focus: focusedText(),
      selected: view.container.querySelector('[aria-selected="true"]')?.textContent,
      calls: onValueChange.mock.calls,
    }).toEqual({ focus: "One", selected: "One", calls: [] });
  });

  it("comes back to the selected tab of a manual list it had left from another tab", async () => {
    const onValueChange = vi.fn();
    const { origin } = await mountFromOrigin(tabs(onValueChange, "manual"));
    await pad("moveDown");
    await pad("moveLeft");
    await pad("moveLeft");
    expect(focusedText()).toBe("One");
    await pad("moveUp");
    expect(document.activeElement).toBe(origin);
    await pad("moveDown");
    await settle();
    expect({ focus: focusedText(), calls: onValueChange.mock.calls }).toEqual({
      focus: "Three",
      calls: [],
    });
  });

  it("is where Tab enters a manual tab list it had left from another tab", async () => {
    const onValueChange = vi.fn();
    const { origin } = await mountFromOrigin(tabs(onValueChange, "manual"));
    await realKey("{Tab}");
    await realKey("{ArrowLeft}");
    await realKey("{ArrowLeft}");
    expect(focusedText()).toBe("One");
    fire(() => origin.focus());
    await settle();
    await realKey("{Tab}");
    expect({ focus: focusedText(), calls: onValueChange.mock.calls }).toEqual({
      focus: "Three",
      calls: [],
    });
  });

  it("lands on the current page of a toolbar holding a tab stop after its items", async () => {
    await mountFromOrigin(links("Library", help), "above-end");
    await pad("moveDown");
    expect(focusedText()).toBe("Library");
  });

  it("is where Tab enters a toolbar holding a tab stop after its items", async () => {
    await mountFromOrigin(links("Library", help), "above-end");
    await realKey("{Tab}");
    expect(focusedText()).toBe("Library");
  });
});

describe("the real Tab key on a tab list, under the nav provider", () => {
  it("goes through the list with Tab and Shift+Tab, and keeps the selection", async () => {
    const onValueChange = vi.fn();
    const { origin } = await mountFromOrigin(
      <>
        <TabsRoot activationMode="automatic" defaultValue="Two" onValueChange={onValueChange}>
          <TabsList aria-label="Numbers">
            {["One", "Two", "Three"].map((label) => (
              <TabsTrigger key={label} value={label}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </TabsRoot>
        <button type="button">After</button>
      </>,
    );
    const visited: (string | null | undefined)[] = [];
    for (const key of ["{Tab}", "{Tab}", "{Shift>}{Tab}{/Shift}", "{Shift>}{Tab}{/Shift}"]) {
      await realKey(key);
      visited.push(focusedText());
    }
    expect({ visited, calls: onValueChange.mock.calls }).toEqual({
      visited: ["Two", "After", "Two", origin.textContent],
      calls: [],
    });
  });
});
