import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import "../../../../site/demo.css";
import { ButtonRoot } from "../../src/components/button/button";
import { Dialog } from "../../src/components/dialog/composed";
import { Menu } from "../../src/components/menu/composed";
import { Popover } from "../../src/components/popover/composed";
import { Select } from "../../src/components/select/composed";
import { fire, mount, realKey, settle, unmountAll, waitFor } from "../render-harness";

const ROWS = [
  { value: "one", label: "One" },
  { value: "two", label: "Two" },
];

const SURFACES: readonly (readonly [string, ReactNode])[] = [
  ["select", <Select key="select" label="Fruit" placeholder="Pick" options={ROWS} />],
  ["menu", <Menu key="menu" trigger={<ButtonRoot>Actions</ButtonRoot>} items={ROWS} />],
  ["popover", <Popover key="popover" trigger={<ButtonRoot>Details</ButtonRoot>} title="Storage" />],
  ["dialog", <Dialog key="dialog" trigger={<ButtonRoot>Open</ButtonRoot>} title="Delete" />],
];

afterEach(() => {
  unmountAll();
  document.documentElement.removeAttribute("data-sui-density");
});

function shown(name: string): boolean {
  const content = document.querySelector<HTMLElement>(`[data-part~="${name}:content"]`);
  return content?.checkVisibility({ visibilityProperty: true }) ?? false;
}

// The engine leaves to the stylesheet the place of a sheet, and hiding a list that stays mounted.
describe.each(["touch", "desktop"])("the demo stylesheet at the %s density", (density) => {
  it.each(SURFACES)("shows %s on the screen, and only while it is open", async (name, surface) => {
    document.documentElement.setAttribute("data-sui-density", density);
    mount(
      <>
        {surface}
        <div style={{ height: "300vh" }} />
      </>,
    );
    await settle();
    expect(shown(name)).toBe(false);

    fire(() => document.querySelector<HTMLElement>(`[data-part~="${name}:trigger"]`)?.click());

    await waitFor(() => expect(shown(name)).toBe(true));
    const content = document.querySelector<HTMLElement>(`[data-part~="${name}:content"]`);
    expect(content?.dataset["presentation"] === "sheet").toBe(density === "touch");
    expect(window.scrollY).toBe(0);
    const box = content?.getBoundingClientRect();
    expect(box?.height).toBeGreaterThan(0);
    expect(box?.top).toBeGreaterThanOrEqual(0);
    expect(box?.bottom).toBeLessThanOrEqual(window.innerHeight);

    await waitFor(() => expect(content?.contains(document.activeElement)).toBe(true));
    await realKey("{Escape}");
    await waitFor(() => expect(shown(name)).toBe(false));
  });
});
