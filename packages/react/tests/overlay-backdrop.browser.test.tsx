import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  ColorPickerBackdrop,
  ColorPickerContent,
  ColorPickerPortal,
  ColorPickerPositioner,
  ColorPickerRoot,
  ColorPickerTrigger,
} from "../src/components/color-picker/color-picker";
import {
  DatePickerBackdrop,
  DatePickerContent,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerRoot,
  DatePickerTrigger,
} from "../src/components/date-picker/date-picker";
import {
  DialogBackdrop,
  DialogContent,
  DialogPortal,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "../src/components/dialog/dialog";
import {
  MenuBackdrop,
  MenuContent,
  MenuItem,
  MenuItemText,
  MenuPortal,
  MenuPositioner,
  MenuRoot,
  MenuTrigger,
  MenuTriggerItem,
} from "../src/components/menu/menu";
import {
  PopoverBackdrop,
  PopoverContent,
  PopoverPortal,
  PopoverPositioner,
  PopoverRoot,
  PopoverTitle,
  PopoverTrigger,
} from "../src/components/popover/popover";
import {
  SelectBackdrop,
  SelectContent,
  SelectItem,
  SelectItemText,
  SelectPortal,
  SelectPositioner,
  SelectRoot,
  type SelectRootProps,
  SelectTrigger,
} from "../src/components/select/select";
import { fire, mount, settle, unmountAll } from "./render-harness";

afterEach(() => unmountAll());

const sized = { position: "fixed", top: 0, left: 0, width: 40, height: 40, zIndex: 10 } as const;

interface FruitProps {
  readonly modal?: boolean;
  readonly defaultOpen?: boolean;
  readonly onDismiss?: SelectRootProps["onDismiss"];
}

function fruit(props: FruitProps = { defaultOpen: true }): ReactNode {
  return (
    <SelectRoot label="Fruit" presentation="sheet" {...props}>
      <SelectTrigger>Fruit</SelectTrigger>
      <SelectPortal>
        <SelectBackdrop style={sized} />
        <SelectPositioner>
          <SelectContent>
            <SelectItem value="apple">
              <SelectItemText>Apple</SelectItemText>
            </SelectItem>
          </SelectContent>
        </SelectPositioner>
      </SelectPortal>
    </SelectRoot>
  );
}

const families: Record<string, ReactNode> = {
  select: fruit(),
  menu: (
    <MenuRoot presentation="sheet" defaultOpen>
      <MenuTrigger>Actions</MenuTrigger>
      <MenuPortal>
        <MenuBackdrop />
        <MenuPositioner>
          <MenuContent>
            <MenuItem value="open">
              <MenuItemText>Open</MenuItemText>
            </MenuItem>
          </MenuContent>
        </MenuPositioner>
      </MenuPortal>
    </MenuRoot>
  ),
  popover: (
    <PopoverRoot presentation="sheet" defaultOpen>
      <PopoverTrigger>Share</PopoverTrigger>
      <PopoverPortal>
        <PopoverBackdrop />
        <PopoverPositioner>
          <PopoverContent>
            <PopoverTitle>Share</PopoverTitle>
          </PopoverContent>
        </PopoverPositioner>
      </PopoverPortal>
    </PopoverRoot>
  ),
  "date-picker": (
    <DatePickerRoot label="Due date" locale="en-US" presentation="sheet" defaultOpen>
      <DatePickerTrigger />
      <DatePickerPortal>
        <DatePickerBackdrop />
        <DatePickerPositioner>
          <DatePickerContent>Month</DatePickerContent>
        </DatePickerPositioner>
      </DatePickerPortal>
    </DatePickerRoot>
  ),
  "color-picker": (
    <ColorPickerRoot presentation="sheet" defaultOpen>
      <ColorPickerTrigger />
      <ColorPickerPortal>
        <ColorPickerBackdrop />
        <ColorPickerPositioner>
          <ColorPickerContent>Colors</ColorPickerContent>
        </ColorPickerPositioner>
      </ColorPickerPortal>
    </ColorPickerRoot>
  ),
};

function Host(props: { readonly children: ReactNode; readonly defaultOpen?: boolean }): ReactNode {
  return (
    <DialogRoot defaultOpen={props.defaultOpen}>
      <DialogTrigger>Edit</DialogTrigger>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPositioner>
          <DialogContent>
            <DialogTitle>Edit</DialogTitle>
            {props.children}
          </DialogContent>
        </DialogPositioner>
      </DialogPortal>
    </DialogRoot>
  );
}

function find(selector: string): HTMLElement {
  const node = document.querySelector<HTMLElement>(selector);
  if (node === null) throw new Error(`nothing at ${selector}`);
  return node;
}

async function realPress(node: HTMLElement): Promise<void> {
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    await userEvent.click(node);
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  }
  await settle();
}

async function openHost(children: ReactNode): Promise<void> {
  mount(<Host>{children}</Host>);
  await settle();
  fire(() => find('[data-part~="dialog:trigger"]').click());
  await settle();
}

describe("the backdrop of a surface opened inside a modal dialog", () => {
  for (const [name, family] of Object.entries(families)) {
    it(`is not inert: ${name}`, async () => {
      await openHost(family);

      expect(find(`[data-part~="${name}:backdrop"]`).closest("[inert]")).toBeNull();
    });
  }

  for (const modal of [false, true]) {
    for (const together of [true, false]) {
      const when = together ? "mounted open with it" : "opened afterwards";
      it(`takes a real press on the select backdrop, modal ${modal}, ${when}`, async () => {
        const onDismiss = vi.fn();
        await openHost(fruit({ modal, defaultOpen: together, onDismiss }));
        if (!together) {
          fire(() => find('[data-part~="select:trigger"]').click());
          await settle();
        }

        await realPress(find('[data-part~="select:backdrop"]'));

        expect(onDismiss).toHaveBeenCalledWith({ reason: "outside-pointer" });
        expect(find('[data-part~="select:trigger"]').getAttribute("aria-expanded")).toBe("false");
        expect(find('[data-part~="dialog:content"]').dataset["state"]).toBe("open");
      });
    }
  }

  it("leaves a nested dialog mounted open in the same commit live", async () => {
    mount(
      <Host defaultOpen>
        <Host defaultOpen>Inner</Host>
      </Host>,
    );
    await settle();
    const nested = find('[data-part~="dialog:content"][data-nested]').id;
    const inner = (name: string): HTMLElement => find(`[id="${nested.replace(/content$/, name)}"]`);

    expect(inner("content").closest("[inert]")).toBeNull();
    expect(inner("content").closest('[aria-hidden="true"]')).toBeNull();
    expect(inner("positioner").closest("[inert]")).toBeNull();
    expect(inner("backdrop").closest("[inert]")).toBeNull();
  });
});

describe("the backdrop of a surface opened inside another layer", () => {
  it("leaves a popover open when the sheet select it holds is closed by its backdrop", async () => {
    const onDismiss = vi.fn();
    mount(
      <PopoverRoot>
        <PopoverTrigger>Share</PopoverTrigger>
        <PopoverPortal>
          <PopoverPositioner>
            <PopoverContent>
              <PopoverTitle>Share</PopoverTitle>
              {fruit({ onDismiss })}
            </PopoverContent>
          </PopoverPositioner>
        </PopoverPortal>
      </PopoverRoot>,
    );
    await settle();
    fire(() => find('[data-part~="popover:trigger"]').click());
    await settle();
    fire(() => find('[data-part~="select:trigger"]').click());
    await settle();

    await realPress(find('[data-part~="select:backdrop"]'));

    expect(onDismiss).toHaveBeenCalledWith({ reason: "outside-pointer" });
    expect(find('[data-part~="popover:trigger"]').getAttribute("aria-expanded")).toBe("true");
  });

  it("still closes the whole menu tree from the backdrop of a portalled submenu", async () => {
    mount(
      <MenuRoot presentation="sheet">
        <MenuTrigger>Actions</MenuTrigger>
        <MenuPortal>
          <MenuPositioner>
            <MenuContent>
              <MenuRoot presentation="sheet">
                <MenuTriggerItem value="share">
                  <MenuItemText>Share</MenuItemText>
                </MenuTriggerItem>
                <MenuPortal disabled={false}>
                  <MenuBackdrop style={sized} />
                  <MenuPositioner>
                    <MenuContent>
                      <MenuItem value="copy-link">
                        <MenuItemText>Copy link</MenuItemText>
                      </MenuItem>
                    </MenuContent>
                  </MenuPositioner>
                </MenuPortal>
              </MenuRoot>
            </MenuContent>
          </MenuPositioner>
        </MenuPortal>
      </MenuRoot>,
    );
    await settle();
    fire(() => find('[data-part~="menu:trigger"]').click());
    await settle();
    fire(() => find('[data-part~="menu:trigger-item"]').click());
    await settle();

    await realPress(find('[data-part~="menu:backdrop"]'));

    expect(find('[data-part~="menu:trigger"]').getAttribute("aria-expanded")).toBe("false");
  });
});
