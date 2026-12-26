import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import {
  ColorPickerContent,
  ColorPickerPortal,
  ColorPickerPositioner,
  ColorPickerRoot,
  ColorPickerTrigger,
  ColorPickerTriggerSwatch,
} from "../src/components/color-picker/color-picker";
import {
  DatePickerContent,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerRoot,
  DatePickerTrigger,
} from "../src/components/date-picker/date-picker";
import {
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuItemText,
  MenuPortal,
  MenuPositioner,
  MenuRoot,
  MenuTrigger,
} from "../src/components/menu/menu";
import {
  SelectContent,
  SelectItem,
  SelectItemText,
  SelectPortal,
  SelectPositioner,
  SelectRoot,
  SelectTrigger,
} from "../src/components/select/select";
import {
  TooltipContent,
  TooltipPortal,
  TooltipPositioner,
  TooltipRoot,
  TooltipTrigger,
} from "../src/components/tooltip/tooltip";
import { fire, mount, queryPart, realKey, settle, unmountAll, waitFor } from "./render-harness";

declare module "vitest/browser" {
  interface BrowserCommands {
    mouse: (
      steps: readonly { type: "down" | "move" | "up"; x: number; y: number }[],
    ) => Promise<void>;
  }
}

afterEach(() => unmountAll());

async function realClick(node: HTMLElement): Promise<void> {
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    const box = node.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    await commands.mouse([
      { type: "move", x, y },
      { type: "down", x, y },
      { type: "up", x, y },
    ]);
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  }
  await settle();
}

interface SceneProps {
  readonly id: string | undefined;
  readonly defaultOpen?: boolean;
  readonly modal?: boolean;
  readonly onDismiss?: () => void;
  readonly ids?: { readonly trigger: string };
  readonly label?: string | undefined;
}

const own = (id: string | undefined): { id?: string } => (id === undefined ? {} : { id });

function Menu({ id, ...root }: SceneProps): ReactNode {
  return (
    <MenuRoot presentation="popup" {...root}>
      <MenuTrigger {...own(id)}>Actions</MenuTrigger>
      <MenuPortal>
        <MenuPositioner>
          <MenuContent>
            <MenuItem value="open">
              <MenuItemText>Open</MenuItemText>
            </MenuItem>
          </MenuContent>
        </MenuPositioner>
      </MenuPortal>
    </MenuRoot>
  );
}

function Select({ id, ...root }: SceneProps): ReactNode {
  return (
    <SelectRoot label="Fruit" presentation="popup" {...root}>
      <SelectTrigger {...own(id)}>Fruit</SelectTrigger>
      <SelectPortal>
        <SelectPositioner>
          <SelectContent>
            <SelectItem value="apple">
              <SelectItemText>apple</SelectItemText>
            </SelectItem>
          </SelectContent>
        </SelectPositioner>
      </SelectPortal>
    </SelectRoot>
  );
}

function DatePicker({ id, ...root }: SceneProps): ReactNode {
  return (
    <DatePickerRoot label="Due date" locale="en-US" presentation="popup" {...root}>
      <DatePickerTrigger {...own(id)}>Date</DatePickerTrigger>
      <DatePickerPortal>
        <DatePickerPositioner>
          <DatePickerContent>
            <div style={{ width: 120, height: 60 }} />
          </DatePickerContent>
        </DatePickerPositioner>
      </DatePickerPortal>
    </DatePickerRoot>
  );
}

function ColorPicker({ id, ...root }: SceneProps): ReactNode {
  return (
    <ColorPickerRoot presentation="popup" {...root}>
      <ColorPickerTrigger {...own(id)}>
        <ColorPickerTriggerSwatch />
        Colour
      </ColorPickerTrigger>
      <ColorPickerPortal>
        <ColorPickerPositioner>
          <ColorPickerContent>
            <div style={{ width: 120, height: 60 }} />
          </ColorPickerContent>
        </ColorPickerPositioner>
      </ColorPickerPortal>
    </ColorPickerRoot>
  );
}

function Stage({ children }: { readonly children: ReactNode }): ReactNode {
  return <div style={{ paddingLeft: 150, paddingTop: 300 }}>{children}</div>;
}

const trigger = (): HTMLElement => queryPart(document.body, "trigger") as HTMLElement;
const content = (): HTMLElement | null => queryPart(document.body, "content");
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function placedAt(node: ReactNode): Promise<{ x: number; y: number }> {
  const view = mount(<Stage>{node}</Stage>);
  await settle();
  await pause(200);
  await settle();
  const box = (queryPart(document.body, "positioner") as HTMLElement).getBoundingClientRect();
  view.unmount();
  return { x: Math.round(box.x), y: Math.round(box.y) };
}

describe("tooltip — a trigger that carries its own id", () => {
  it("is placed against its trigger", async () => {
    const scene = (id: string | undefined): ReactNode => (
      <TooltipRoot defaultOpen>
        <TooltipTrigger {...own(id)}>Rename</TooltipTrigger>
        <TooltipPortal>
          <TooltipPositioner>
            <TooltipContent>Rename this file</TooltipContent>
          </TooltipPositioner>
        </TooltipPortal>
      </TooltipRoot>
    );

    expect(await placedAt(scene("mine"))).toEqual(await placedAt(scene(undefined)));
  });

  it("opens on a hover", async () => {
    mount(
      <Stage>
        <TooltipRoot openDelay={20}>
          <TooltipTrigger id="mine">Rename</TooltipTrigger>
          <TooltipPortal>
            <TooltipPositioner>
              <TooltipContent>Rename this file</TooltipContent>
            </TooltipPositioner>
          </TooltipPortal>
        </TooltipRoot>
      </Stage>,
    );
    await settle();
    const node = trigger();

    fire(() =>
      node.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" })),
    );

    await waitFor(() => expect(content()).not.toBeNull());
  });
});

for (const [name, Scene] of [
  ["menu", Menu],
  ["select", Select],
  ["date-picker", DatePicker],
  ["color-picker", ColorPicker],
] as const) {
  describe(`${name} — a trigger that carries its own id`, () => {
    it("is placed against its trigger", async () => {
      const control = await placedAt(<Scene id={undefined} defaultOpen />);

      expect(await placedAt(<Scene id="mine" defaultOpen />)).toEqual(control);
    });

    it("closes on a press on its trigger, which is not an outside press", async () => {
      const onDismiss = vi.fn();
      mount(
        <Stage>
          <Scene id="mine" modal={false} onDismiss={onDismiss} />
        </Stage>,
      );
      await settle();

      await realClick(trigger());
      await waitFor(() => expect(trigger().getAttribute("aria-expanded")).toBe("true"));
      await pause(400);

      await realClick(trigger());

      await waitFor(() => expect(trigger().getAttribute("aria-expanded")).toBe("false"));
      await pause(200);
      expect(trigger().getAttribute("aria-expanded")).toBe("false");
      expect(onDismiss).not.toHaveBeenCalled();
    });

    it.each([true, false])("gives the focus back to it on Escape, modal %s", async (modal) => {
      mount(
        <Stage>
          <Scene id="mine" modal={modal} />
        </Stage>,
      );
      await settle();
      expect(document.activeElement).toBe(document.body);

      fire(() => trigger().click());
      await waitFor(() => expect(content()?.contains(document.activeElement)).toBe(true));

      await realKey("{Escape}");

      await waitFor(() => expect(document.activeElement).toBe(trigger()));
    });
  });
}

describe("menu — Tab out of a trigger that carries its own id", () => {
  it("lands after the trigger of a modal menu", async () => {
    mount(
      <Stage>
        <Menu id="mine" modal />
        <button type="button">After</button>
      </Stage>,
    );
    await settle();

    fire(() => trigger().click());
    await waitFor(() => expect(content()?.contains(document.activeElement)).toBe(true));

    await realKey("{Tab}");

    await waitFor(() => expect(document.activeElement?.textContent).toBe("After"));
  });
});

describe("menu — a context trigger that carries its own id", () => {
  it("opens on a right click and takes the focus back on Escape", async () => {
    mount(
      <Stage>
        <MenuRoot presentation="popup" label="Row actions">
          <MenuContextTrigger id="mine">Row</MenuContextTrigger>
          <MenuPortal>
            <MenuPositioner>
              <MenuContent>
                <MenuItem value="open">
                  <MenuItemText>Open</MenuItemText>
                </MenuItem>
              </MenuContent>
            </MenuPositioner>
          </MenuPortal>
        </MenuRoot>
      </Stage>,
    );
    await settle();
    const region = queryPart(document.body, "context-trigger") as HTMLElement;

    fire(() =>
      region.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: 200,
          clientY: 310,
        }),
      ),
    );
    await waitFor(() => expect(content()?.contains(document.activeElement)).toBe(true));

    await realKey("{Escape}");

    await waitFor(() => expect(document.activeElement).toBe(region));
  });
});

for (const [name, Scene, surface] of [
  ["menu", Menu, "menu"],
  ["select", Select, "listbox"],
] as const) {
  describe(`${name} — an id given through the root's ids`, () => {
    const mine = { id: undefined, ids: { trigger: "mine" }, label: undefined };

    it("names the surface after the trigger and places it against it", async () => {
      const control = await placedAt(<Scene id={undefined} label={undefined} defaultOpen />);
      expect(await placedAt(<Scene {...mine} defaultOpen />)).toEqual(control);

      mount(
        <Stage>
          <Scene {...mine} defaultOpen />
        </Stage>,
      );
      await settle();

      expect(trigger().id).toBe("mine");
      const named = document.querySelector(`[role="${surface}"]`);
      expect(named?.getAttribute("aria-labelledby")).toBe("mine");
    });

    it("gives the focus back to the trigger on Escape", async () => {
      mount(
        <Stage>
          <Scene {...mine} />
        </Stage>,
      );
      await settle();

      fire(() => trigger().click());
      await waitFor(() => expect(content()?.contains(document.activeElement)).toBe(true));

      await realKey("{Escape}");

      await waitFor(() => expect(document.activeElement).toBe(trigger()));
    });
  });
}
