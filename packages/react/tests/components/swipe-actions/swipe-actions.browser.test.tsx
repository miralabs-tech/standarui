import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, server } from "vitest/browser";
import { SwipeActions } from "../../../src/components/swipe-actions/composed";
import {
  expectNoAxeViolations,
  mount,
  queryPart,
  queryParts,
  unmountAll,
  waitFor,
} from "../../render-harness";

declare module "vitest/browser" {
  interface BrowserCommands {
    touch: (
      steps: readonly { type: "start" | "move" | "end"; x: number; y: number }[],
    ) => Promise<void>;
  }
}

const SHEET = `
  [data-part~="swipe-actions:root"] { position: relative; overflow: hidden; width: 300px; }
  [data-part~="swipe-actions:group"] { position: absolute; top: 0; bottom: 0; display: flex; }
  [data-part~="swipe-actions:group"][data-side="start"] { left: 0; }
  [data-part~="swipe-actions:group"][data-side="end"] { right: 0; }
  [data-part~="swipe-actions:action"] { width: 80px; }
  [data-part~="swipe-actions:content"] { position: relative; height: 40px; background: white; translate: var(--sui-swipe-actions-offset, 0px); }
`;

function Rows({
  onDelete,
  onOpenChange,
  dir,
  motion,
  startless,
}: {
  readonly onDelete?: () => void;
  readonly onOpenChange?: (details: { open: boolean }) => void;
  readonly dir?: "rtl";
  readonly motion?: "reduced" | "full";
  readonly startless?: boolean;
}) {
  return (
    <main dir={dir} data-motion={motion ?? "reduced"}>
      <style>{SHEET}</style>
      {["Report.pdf", "Notes.txt"].map((name) => (
        <SwipeActions
          key={name}
          id={name}
          dir={dir}
          onOpenChange={onOpenChange}
          menuLabel={`Actions for ${name}`}
          actions={[
            ...(startless ? [] : [{ key: "archive", label: "Archive", side: "start" as const }]),
            { key: "delete", label: "Delete", side: "end", destructive: true, onSelect: onDelete },
          ]}
        >
          {name}
        </SwipeActions>
      ))}
      <button type="button" data-elsewhere="">
        elsewhere
      </button>
    </main>
  );
}

let pointer = 20;

function send(node: EventTarget, type: string, x: number, pointerType: string): void {
  node.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: pointer,
      pointerType,
      isPrimary: true,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      clientX: x,
      clientY: 10,
    }),
  );
}

async function swipe(row: HTMLElement, travel: number, pointerType = "touch"): Promise<void> {
  pointer += 1;
  const content = queryPart(row, "content") as HTMLElement;
  act(() => send(content, "pointerdown", 150, pointerType));
  act(() => send(document, "pointermove", 150 + Math.sign(travel) * 6, pointerType));
  act(() => send(document, "pointermove", 150 + travel, pointerType));
  await new Promise((resolve) => setTimeout(resolve, 150));
  act(() => send(document, "pointerup", 150 + travel, pointerType));
}

function tap(node: HTMLElement): void {
  pointer += 1;
  act(() => send(node, "pointerdown", 5, "mouse"));
  act(() => send(node, "pointerup", 5, "mouse"));
  act(() => node.click());
}

const rowsOf = (container: HTMLElement) => queryParts(container, "root");
const stateOf = (row: HTMLElement) => row.getAttribute("data-state");
const offsetOf = (row: HTMLElement) => row.style.getPropertyValue("--sui-swipe-actions-offset");

afterEach(() => {
  unmountAll();
});

describe("SwipeActions", () => {
  it.each(["touch", "pen"])("opens past 45 %% with a %s", async (pointerType) => {
    const onOpenChange = vi.fn();
    const handle = mount(<Rows onOpenChange={onOpenChange} />);
    const [row] = rowsOf(handle.container) as [HTMLElement];

    await swipe(row, -50, pointerType);

    expect(stateOf(row)).toBe("open");
    expect(row.getAttribute("data-side")).toBe("end");
    expect(offsetOf(row)).toBe("-80px");
    expect(row.style.getPropertyValue("--sui-swipe-actions-size")).toBe("80px");
    expect(row.hasAttribute("data-swiping")).toBe(false);
    expect(onOpenChange).toHaveBeenLastCalledWith({ open: true, side: "end" });
    await expectNoAxeViolations(handle.container);
  });

  it("says it opened once per change of side", async () => {
    const onOpenChange = vi.fn();
    const handle = mount(<Rows onOpenChange={onOpenChange} />);
    const [row] = rowsOf(handle.container) as [HTMLElement];
    await swipe(row, -60);

    await swipe(row, -20);
    expect(offsetOf(row)).toBe("-80px");

    pointer += 1;
    const content = queryPart(row, "content") as HTMLElement;
    act(() => send(content, "pointerdown", 150, "touch"));
    act(() => send(document, "pointermove", 130, "touch"));
    act(() => send(document, "pointercancel", 130, "touch"));
    expect(offsetOf(row)).toBe("-80px");
    expect(onOpenChange.mock.calls).toEqual([[{ open: true, side: "end" }]]);

    await swipe(row, 220);
    expect(onOpenChange).toHaveBeenLastCalledWith({ open: true, side: "start" });
    expect(onOpenChange).toHaveBeenCalledTimes(2);
  });

  it("settles back short of 45 %, and ignores a mouse", async () => {
    const handle = mount(<Rows />);
    const [row] = rowsOf(handle.container) as [HTMLElement];

    await swipe(row, 30);
    expect(stateOf(row)).toBe("closed");
    expect(offsetOf(row)).toBe("");

    await swipe(row, 80, "mouse");
    expect(stateOf(row)).toBe("closed");
    await expectNoAxeViolations(handle.container);
  });

  it("mirrors the swipe in RTL", async () => {
    const handle = mount(<Rows dir="rtl" />);
    const [row] = rowsOf(handle.container) as [HTMLElement];

    await swipe(row, -60);

    expect(row.getAttribute("data-side")).toBe("start");
    expect(offsetOf(row)).toBe("80px");
  });

  it("only resists on a side without actions", async () => {
    const handle = mount(<Rows startless />);
    const [row] = rowsOf(handle.container) as [HTMLElement];

    await swipe(row, 120);

    expect(stateOf(row)).toBe("closed");
    expect(offsetOf(row)).toBe("");
  });

  it("keeps the swiped buttons out of reach while closed", () => {
    const handle = mount(<Rows />);
    for (const group of queryParts(handle.container, "group")) {
      expect(group.inert).toBe(true);
      expect(group.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("closes on an outside press, Escape, a scroll and another row", async () => {
    const handle = mount(<Rows />);
    const [first, second] = rowsOf(handle.container) as [HTMLElement, HTMLElement];
    const elsewhere = handle.container.querySelector("[data-elsewhere]") as HTMLElement;

    await swipe(first, -60);
    act(() => {
      send(elsewhere, "pointerdown", 5, "mouse");
      send(elsewhere, "pointerup", 5, "mouse");
      elsewhere.click();
    });
    await waitFor(() => expect(stateOf(first)).toBe("closed"));

    await swipe(first, -60);
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
    });
    expect(stateOf(first)).toBe("closed");

    await swipe(first, -60);
    act(() => {
      document.dispatchEvent(new Event("scroll"));
    });
    expect(stateOf(first)).toBe("closed");

    await swipe(first, -60);
    await swipe(second, -60);
    expect(stateOf(first)).toBe("closed");
    expect(stateOf(second)).toBe("open");
  });

  it("closes on a tap of its own row", async () => {
    const handle = mount(<Rows />);
    const [row] = rowsOf(handle.container) as [HTMLElement];
    await swipe(row, -60);
    await new Promise((resolve) => setTimeout(resolve, 0));

    tap(queryPart(row, "content") as HTMLElement);

    expect(stateOf(row)).toBe("closed");
  });

  it("runs an action from the swiped button and from the menu", async () => {
    const onDelete = vi.fn();
    const handle = mount(<Rows onDelete={onDelete} />);
    const [row] = rowsOf(handle.container) as [HTMLElement];

    await swipe(row, -60);
    const button = queryParts(row, "action").find((node) => node.textContent === "Delete");
    await new Promise((resolve) => setTimeout(resolve, 0));
    tap(button as HTMLElement);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(stateOf(row)).toBe("closed");

    const trigger = row.querySelector('[aria-label="Actions for Report.pdf"]') as HTMLElement;
    act(() => trigger.click());
    const find = (): HTMLElement | undefined =>
      [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
        (node) => node.textContent === "Delete",
      );
    await waitFor(() => expect(find()).toBeDefined());
    const item = find() as HTMLElement;
    await expectNoAxeViolations(document.querySelector('[role="menu"]') as HTMLElement);
    act(() => item.click());
    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(2));
  });

  const openRow = async (container: HTMLElement) => {
    const [row] = rowsOf(container) as [HTMLElement];
    await swipe(row, -60);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const button = queryParts(row, "action").find((node) => node.textContent === "Delete");
    return { row, button: button as HTMLElement };
  };

  it.each([
    ["touch", 12],
    ["touch", -15],
    ["pen", 15],
  ])("runs an action pressed with a %s that slips by %i px", async (pointerType, slip) => {
    const onDelete = vi.fn();
    const handle = mount(<Rows onDelete={onDelete} />);
    const { row, button } = await openRow(handle.container);

    pointer += 1;
    act(() => send(button, "pointerdown", 250, pointerType));
    act(() => send(document, "pointermove", 250 + slip, pointerType));
    expect(row.hasAttribute("data-swiping")).toBe(false);
    act(() => send(document, "pointerup", 250 + slip, pointerType));
    act(() => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    });

    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("closes the row by a swipe that starts on an action, without running it", async () => {
    const onDelete = vi.fn();
    const handle = mount(<Rows onDelete={onDelete} />);
    const { row, button } = await openRow(handle.container);

    pointer += 1;
    act(() => send(button, "pointerdown", 230, "touch"));
    act(() => send(document, "pointermove", 250, "touch"));
    expect(row.hasAttribute("data-swiping")).toBe(true);
    act(() => send(document, "pointermove", 300, "touch"));
    await new Promise((resolve) => setTimeout(resolve, 150));
    act(() => send(document, "pointerup", 300, "touch"));
    act(() => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    });

    expect(stateOf(row)).toBe("closed");
    expect(onDelete).not.toHaveBeenCalled();
  });

  it.skipIf(server.browser !== "chromium")("runs an action under a real finger", async () => {
    const onDelete = vi.fn();
    const handle = mount(<Rows onDelete={onDelete} />);
    const { button } = await openRow(handle.container);
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;

    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
    await commands.touch([
      { type: "start", x, y },
      { type: "move", x: x + 12, y },
      { type: "end", x: x + 12, y },
    ]);
    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
  });

  it("unmounts in the middle of a swipe", () => {
    const handle = mount(<Rows />);
    const [row] = rowsOf(handle.container) as [HTMLElement];
    const content = queryPart(row, "content") as HTMLElement;
    act(() => send(content, "pointerdown", 150, "touch"));
    act(() => send(document, "pointermove", 100, "touch"));

    handle.unmount();

    expect(() => send(document, "pointerup", 100, "touch")).not.toThrow();
  });

  it.each([
    ["full", -30, "-30px", "0px"],
    ["full", -50, "-50px", "-80px"],
    ["reduced", -30, "", ""],
    ["reduced", -50, "", ""],
  ] as const)("settles a release (%s motion, %i px)", async (motion, travel, from, to) => {
    const handle = mount(<Rows motion={motion} />);
    const [row] = rowsOf(handle.container) as [HTMLElement];

    await swipe(row, travel);

    const frames = row.getAnimations().map((animation) => {
      const list = (animation.effect as KeyframeEffect).getKeyframes();
      return [list[0]?.["--sui-swipe-actions-offset"], list.at(-1)?.["--sui-swipe-actions-offset"]];
    });
    expect(frames).toEqual(motion === "full" ? [[from, to]] : []);
  });
});
