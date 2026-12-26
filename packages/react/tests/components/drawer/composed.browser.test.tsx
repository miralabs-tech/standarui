import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { Button } from "../../../src/components/button/composed";
import { Drawer, type DrawerComposedProps } from "../../../src/components/drawer/composed";
import {
  expectNoAxeViolations,
  fire,
  mount,
  queryPart,
  realKey,
  settle,
  twoFrames,
  unmountAll,
} from "../../render-harness";

afterEach(() => {
  unmountAll();
});

function filters(props: Partial<DrawerComposedProps> = {}) {
  return mount(
    <Drawer
      trigger={<Button>Filters</Button>}
      title="Filters"
      detents={[0.5, 1]}
      grabberLabel="Resize sheet"
      parts={{ portal: { disabled: true } }}
      {...props}
    >
      <button type="button">Inside</button>
    </Drawer>,
  );
}

async function openFrom(container: HTMLElement): Promise<HTMLElement> {
  const trigger = queryPart(container, "trigger") as HTMLElement;
  fire(() => trigger.focus());
  await realKey("{Enter}");
  await vi.waitFor(() => expect(queryPart(container, "content")).not.toBeNull());
  return trigger;
}

describe("Drawer", () => {
  it("opens from its trigger, named by its title, with the focus trapped", async () => {
    const { container } = filters();
    await openFrom(container);
    const content = queryPart(container, "content") as HTMLElement;

    await expect.element(page.getByRole("dialog", { name: "Filters" })).toBeInTheDocument();
    for (let press = 0; press < 4; press++) {
      expect(content.contains(document.activeElement)).toBe(true);
      await realKey("{Tab}");
    }
  });

  it("steps through its detents with the grabber's arrow keys", async () => {
    const { container } = filters();
    await openFrom(container);
    const grabber = queryPart(container, "grabber") as HTMLElement;
    fire(() => grabber.focus());

    expect(grabber.getAttribute("aria-valuenow")).toBe("50");
    await realKey("{ArrowUp}");
    expect(grabber.getAttribute("aria-valuenow")).toBe("100");
    await realKey("{ArrowDown}");
    expect(grabber.getAttribute("aria-valuenow")).toBe("50");
  });

  it("closes with Escape and gives the focus back to its trigger", async () => {
    const { container } = filters();
    const trigger = await openFrom(container);

    await realKey("{Escape}");

    await vi.waitFor(() => {
      expect(queryPart(container, "content")).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  });

  it("lays its actions out in a row, the grabber still last", async () => {
    const onPress = vi.fn();
    const { container } = filters({
      actions: [
        { label: "Apply", onPress },
        { label: "Cancel", cancel: true },
      ],
    });
    await openFrom(container);
    const content = queryPart(container, "content") as HTMLElement;

    expect(queryPart(container, "actions")?.textContent).toBe("ApplyCancel");
    expect(content.lastElementChild).toBe(queryPart(container, "grabber"));
    fire(() => (queryPart(container, "action-trigger") as HTMLElement).click());
    await settle();
    expect(onPress).toHaveBeenCalledOnce();
  });

  it("places no grabber without its label", async () => {
    const { container } = filters({ grabberLabel: undefined });
    await openFrom(container);

    expect(queryPart(container, "grabber")).toBeNull();
  });

  it("keeps `disabled` to the trigger, as the dialog does", async () => {
    const { container } = filters({ disabled: true, defaultOpen: true });
    await settle();
    await twoFrames();

    expect((queryPart(container, "trigger") as HTMLButtonElement).disabled).toBe(true);
    expect(queryPart(container, "grabber")?.getAttribute("tabindex")).toBe("0");
  });

  it("passes axe once open", async () => {
    const { container } = filters({ defaultOpen: true, closeLabel: "Close" });
    await settle();
    await twoFrames();

    await expectNoAxeViolations(container);
  });
});
