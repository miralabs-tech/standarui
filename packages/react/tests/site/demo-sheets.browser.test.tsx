import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import "../../../../site/demo.css";
import { ButtonRoot } from "../../src/components/button/button";
import { Dialog } from "../../src/components/dialog/composed";
import { Menu } from "../../src/components/menu/composed";
import { Popover } from "../../src/components/popover/composed";
import { Select } from "../../src/components/select/composed";
import { fire, mount, settle, unmountAll, waitFor } from "../render-harness";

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

// The engine leaves a sheet's place to the stylesheet: with none it opens at the end of the page.
describe("the demo stylesheet on a touch screen", () => {
  it.each(SURFACES)("opens the sheet of %s on the screen", async (name, surface) => {
    document.documentElement.setAttribute("data-sui-density", "touch");
    mount(
      <>
        {surface}
        <div style={{ height: "300vh" }} />
      </>,
    );
    await settle();

    fire(() => document.querySelector<HTMLElement>(`[data-part~="${name}:trigger"]`)?.click());

    const content = document.querySelector<HTMLElement>(`[data-part~="${name}:content"]`);
    await waitFor(() => expect(content?.dataset["state"]).toBe("open"));
    expect(content?.dataset["presentation"]).toBe("sheet");
    expect(window.scrollY).toBe(0);
    const box = content?.getBoundingClientRect();
    expect(box?.height).toBeGreaterThan(0);
    expect(box?.top).toBeGreaterThanOrEqual(0);
    expect(box?.bottom).toBeLessThanOrEqual(window.innerHeight);
  });
});
