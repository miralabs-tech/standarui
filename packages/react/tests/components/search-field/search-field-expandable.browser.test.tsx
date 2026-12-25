import { act, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SearchField } from "../../../src/components/search-field/composed";
import { expectNoAxeViolations, mount, queryPart, realKey, unmountAll } from "../../render-harness";

const SHEET = `[hidden] { display: none !important; }`;

const onExpandedChange = vi.fn();

function view(props: { readonly hotkey?: boolean; readonly controlled?: boolean } = {}) {
  function Field() {
    const [expanded, setExpanded] = useState(false);
    return (
      <form>
        <style>{SHEET}</style>
        <SearchField
          expandable
          expandLabel="Search"
          label="Search files"
          name="q"
          expanded={props.controlled ? expanded : undefined}
          hotkey={props.hotkey ? (event) => event.key === "/" : undefined}
          onExpandedChange={(details) => {
            onExpandedChange(details);
            setExpanded(details.expanded);
          }}
        />
        <button type="button" data-after="">
          after
        </button>
      </form>
    );
  }
  return <Field />;
}

const trigger = (root: ParentNode) => queryPart(root, "expand-trigger") as HTMLButtonElement;
const control = (root: ParentNode) => queryPart(root, "control") as HTMLInputElement;
const expanded = (root: ParentNode) => queryPart(root, "root")?.hasAttribute("data-expanded");

afterEach(() => {
  onExpandedChange.mockReset();
  unmountAll();
});

describe("expandable SearchField", () => {
  it.each([false, true])(
    "opens focused and closes on Escape (controlled %s)",
    async (controlled) => {
      const handle = mount(view({ controlled }));
      await expectNoAxeViolations(handle.container);

      act(() => trigger(handle.container).click());

      expect(expanded(handle.container)).toBe(true);
      expect(document.activeElement).toBe(control(handle.container));
      expect(trigger(handle.container).hidden).toBe(true);
      expect(onExpandedChange).toHaveBeenLastCalledWith({ expanded: true });
      await expectNoAxeViolations(handle.container);

      await realKey("{Escape}");

      expect(expanded(handle.container)).toBe(false);
      expect(document.activeElement).toBe(trigger(handle.container));
    },
  );

  it("closes when left empty and stays open with a value", async () => {
    const handle = mount(view());
    const after = handle.container.querySelector("[data-after]") as HTMLElement;

    act(() => trigger(handle.container).click());
    act(() => after.focus());
    expect(expanded(handle.container)).toBe(false);
    expect(document.activeElement).toBe(after);

    act(() => trigger(handle.container).click());
    await realKey("a");
    act(() => after.focus());
    expect(expanded(handle.container)).toBe(true);

    act(() => control(handle.container).focus());
    await realKey("{Escape}");
    expect(control(handle.container).value).toBe("");
    expect(expanded(handle.container)).toBe(true);
  });

  it("opens on its hotkey", async () => {
    const handle = mount(view({ hotkey: true }));

    await realKey("/");

    expect(expanded(handle.container)).toBe(true);
    expect(document.activeElement).toBe(control(handle.container));
  });
});
