import { act, type ReactNode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReorderList } from "../../../src/components/reorder-list/composed";
import {
  expectNoAxeViolations,
  mount,
  queryParts,
  unmountAll,
  waitFor,
} from "../../render-harness";

const SHEET = `
  ul { margin: 0; padding: 0; list-style: none; width: 300px; }
  li { display: flex; height: 40px; }
  li { translate: 0 calc(var(--sui-reorder-list-offset, 0px) + var(--sui-reorder-list-shift, 0px)); }
  li[data-key="b"] { height: 80px; }
  [data-part~="reorder-list:handle"] { width: 40px; touch-action: none; }
  .scroller { height: 100px; overflow-y: auto; }
`;

const onReorder = vi.fn();

function Tasks({
  initial = ["a", "b", "c"],
  disabled,
  announce,
  apply,
  motion,
}: {
  readonly initial?: string[];
  readonly disabled?: boolean;
  readonly announce?: boolean;
  readonly apply?: "refused" | "later";
  readonly motion?: "full" | undefined;
}) {
  const [items, setItems] = useState(initial);
  return (
    <main data-motion={motion ?? "reduced"}>
      <style>{SHEET}</style>
      <button type="button" data-add="" onClick={() => setItems([...items, "z"])}>
        add
      </button>
      <div className="scroller">
        <ReorderList
          aria-label="Tasks"
          items={items}
          getKey={(item) => item}
          getLabel={(item) => item}
          moveUpLabel={(name) => `Move ${name} up`}
          moveDownLabel={(name) => `Move ${name} down`}
          announceMove={
            announce
              ? ({ label, position, total }) => `${label}: ${position} of ${total}`
              : undefined
          }
          disabled={disabled}
          onReorder={(next, details) => {
            onReorder(next, details);
            if (apply === "later") setTimeout(() => setItems(next), 30);
            else if (apply !== "refused") setItems(next);
          }}
        >
          {(item) => <span>{item}</span>}
        </ReorderList>
      </div>
    </main>
  );
}

const order = (root: ParentNode) => queryParts(root, "item").map((node) => node.dataset.key);
const item = (root: ParentNode, key: string) =>
  root.querySelector(`[data-key="${key}"]`) as HTMLElement;
const button = (root: ParentNode, label: string) =>
  root.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement;

let pointer = 40;

function send(node: EventTarget, type: string, y: number, pointerType: string): void {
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
      clientX: 10,
      clientY: y,
    }),
  );
}

function drag(root: ParentNode, key: string, travel: number, pointerType = "touch") {
  pointer += 1;
  const handle = item(root, key).querySelector('[data-part~="reorder-list:handle"]') as HTMLElement;
  const box = handle.getBoundingClientRect();
  const start = box.top + 5;
  act(() => send(handle, "pointerdown", start, pointerType));
  act(() => send(document, "pointermove", start + Math.sign(travel) * 6, pointerType));
  act(() => send(document, "pointermove", start + travel, pointerType));
  return {
    drop: () => act(() => send(document, "pointerup", start + travel, pointerType)),
    cancel: () => act(() => send(document, "pointercancel", start + travel, pointerType)),
  };
}

afterEach(() => {
  onReorder.mockReset();
  unmountAll();
});

describe("ReorderList", () => {
  it.each(["mouse", "touch", "pen"])("reorders once on a %s drop", async (pointerType) => {
    const handle = mount(<Tasks />);
    const gesture = drag(handle.container, "a", 70, pointerType);

    expect(item(handle.container, "a").hasAttribute("data-dragging")).toBe(true);
    expect(item(handle.container, "a").style.getPropertyValue("--sui-reorder-list-offset")).toBe(
      "70px",
    );
    expect(item(handle.container, "b").style.getPropertyValue("--sui-reorder-list-shift")).toBe(
      "-40px",
    );
    expect(onReorder).not.toHaveBeenCalled();

    gesture.drop();

    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(onReorder.mock.calls[0]?.[1]).toEqual({ key: "a", from: 0, to: 1 });
    expect(order(handle.container)).toEqual(["b", "a", "c"]);
    expect(item(handle.container, "a").style.getPropertyValue("--sui-reorder-list-offset")).toBe(
      "",
    );
    await expectNoAxeViolations(handle.container);
  });

  it("says nothing when the drop changes nothing", () => {
    const handle = mount(<Tasks />);
    drag(handle.container, "a", 10).drop();

    expect(onReorder).not.toHaveBeenCalled();
  });

  it.each(["Escape", "pointercancel"])("puts everything back on %s", (how) => {
    const handle = mount(<Tasks />);
    const gesture = drag(handle.container, "a", 70);

    if (how === "Escape") {
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
        );
      });
    } else gesture.cancel();
    gesture.drop();

    expect(onReorder).not.toHaveBeenCalled();
    expect(item(handle.container, "a").hasAttribute("data-dragging")).toBe(false);
    expect(item(handle.container, "b").style.getPropertyValue("--sui-reorder-list-shift")).toBe("");
  });

  it("cancels when an item is added during a drag", () => {
    const handle = mount(<Tasks />);
    const gesture = drag(handle.container, "a", 70);
    act(() => (handle.container.querySelector("[data-add]") as HTMLElement).click());
    gesture.drop();

    expect(onReorder).not.toHaveBeenCalled();
    expect(item(handle.container, "a").hasAttribute("data-dragging")).toBe(false);
  });

  it("scrolls the nearest scrolling ancestor near its edge", async () => {
    const handle = mount(<Tasks initial={["a", "b", "c", "d", "e"]} />);
    const scroller = handle.container.querySelector(".scroller") as HTMLElement;
    const gesture = drag(handle.container, "a", 85);

    await waitFor(() => expect(scroller.scrollTop).toBeGreaterThan(20));
    gesture.cancel();
  });

  it("stops scrolling where the list ended before the drag", async () => {
    const handle = mount(<Tasks initial={["a", "b", "c", "d", "e"]} />);
    const scroller = handle.container.querySelector(".scroller") as HTMLElement;
    const max = scroller.scrollHeight - scroller.clientHeight;
    const gesture = drag(handle.container, "a", 85);

    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(scroller.scrollTop).toBe(max);
    gesture.cancel();
  });

  it("drags only the list nearest to the handle", () => {
    const onOuter = vi.fn();
    const list = (name: string, items: string[], onDrop: () => void, child?: ReactNode) => (
      <ReorderList
        aria-label={name}
        items={items}
        getKey={(item) => item}
        getLabel={(item) => item}
        moveUpLabel={(item) => `Move ${item} up`}
        moveDownLabel={(item) => `Move ${item} down`}
        onReorder={onDrop}
      >
        {(item) => (item === "a" && child !== undefined ? child : <span>{item}</span>)}
      </ReorderList>
    );
    const handle = mount(
      <main data-motion="reduced">
        <style>{"li { height: auto; min-height: 40px; touch-action: none; }"}</style>
        {list("Outer", ["a", "b"], onOuter, list("Inner", ["x", "y"], onReorder))}
      </main>,
    );
    const grip = item(handle.container, "x").querySelector(
      '[data-part~="reorder-list:handle"]',
    ) as HTMLElement;
    grip.style.cssText = "display: block; width: 40px; height: 40px; touch-action: none";

    pointer += 1;
    const start = grip.getBoundingClientRect().top + 5;
    act(() => send(grip, "pointerdown", start, "touch"));
    act(() => send(document, "pointermove", start + 6, "touch"));
    act(() => send(document, "pointermove", start + 200, "touch"));

    expect(item(handle.container, "a").hasAttribute("data-dragging")).toBe(false);
    act(() => send(document, "pointerup", start + 200, "touch"));
    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(onOuter).not.toHaveBeenCalled();
  });

  it("puts the item back when disabled during a drag", () => {
    const handle = mount(<Tasks />);
    const gesture = drag(handle.container, "a", 70);
    handle.render(<Tasks disabled />);
    gesture.drop();

    expect(onReorder).not.toHaveBeenCalled();
    expect(order(handle.container)).toEqual(["a", "b", "c"]);
    expect(item(handle.container, "a").style.getPropertyValue("--sui-reorder-list-offset")).toBe(
      "",
    );
  });

  it("moves with the buttons, keeps the focus and announces", async () => {
    const handle = mount(<Tasks announce />);
    const down = button(handle.container, "Move a down");

    expect(button(handle.container, "Move a up").disabled).toBe(true);
    down.focus();
    act(() => down.click());

    expect(order(handle.container)).toEqual(["b", "a", "c"]);
    expect(document.activeElement).toBe(button(handle.container, "Move a down"));

    act(() => button(handle.container, "Move a down").click());

    expect(order(handle.container)).toEqual(["b", "c", "a"]);
    expect(document.activeElement).toBe(button(handle.container, "Move a up"));
    await waitFor(() =>
      expect(document.querySelector('[data-sui-live-region="polite"]')?.textContent).toBe(
        "a: 3 of 3",
      ),
    );
    await expectNoAxeViolations(handle.container);
  });

  it("does nothing when disabled", async () => {
    const handle = mount(<Tasks disabled />);
    drag(handle.container, "a", 70).drop();

    expect(onReorder).not.toHaveBeenCalled();
    expect(button(handle.container, "Move a down").disabled).toBe(true);
    await expectNoAxeViolations(handle.container.querySelector("ul") as HTMLElement);
  });

  it("unmounts in the middle of a drag", () => {
    const handle = mount(<Tasks />);
    const gesture = drag(handle.container, "a", 70);

    handle.unmount();

    expect(() => gesture.drop()).not.toThrow();
    expect(onReorder).not.toHaveBeenCalled();
  });

  const said = () => document.querySelector('[data-sui-live-region="polite"]')?.textContent;
  const click = (root: ParentNode, label: string) => act(() => button(root, label).click());
  const pause = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 80)));

  it("forgets a refused move once the items change", async () => {
    const handle = mount(<Tasks announce apply="refused" motion="full" />);
    const region = () => document.querySelector('[data-sui-live-region="polite"]');
    region()?.replaceChildren();
    button(handle.container, "Move a down").focus();
    click(handle.container, "Move a down");
    const add = handle.container.querySelector("[data-add]") as HTMLElement;
    add.focus();
    act(() => add.click());
    await pause();

    expect(said() ?? "").toBe("");
    expect(document.activeElement).toBe(add);
    for (const key of ["a", "b", "c"]) {
      expect(item(handle.container, key).getAnimations()).toHaveLength(0);
    }
  });

  it("glides, keeps the focus and announces when the app applies the move later", async () => {
    const handle = mount(<Tasks announce apply="later" motion="full" />);
    button(handle.container, "Move a down").focus();
    click(handle.container, "Move a down");
    expect(order(handle.container)).toEqual(["a", "b", "c"]);

    await waitFor(() => expect(said()).toBe("a: 2 of 3"));

    expect(order(handle.container)).toEqual(["b", "a", "c"]);
    expect(document.activeElement).toBe(button(handle.container, "Move a down"));
  });

  it("settles two quick moves made before the app answers", async () => {
    const handle = mount(<Tasks announce apply="later" />);
    button(handle.container, "Move a down").focus();
    click(handle.container, "Move a down");
    click(handle.container, "Move a down");
    await pause();

    expect(order(handle.container)).toEqual(["b", "a", "c"]);
    await waitFor(() => expect(said()).toBe("a: 2 of 3"));
    click(handle.container, "Move a down");
    await waitFor(() => expect(said()).toBe("a: 3 of 3"));
    expect(document.activeElement).toBe(button(handle.container, "Move a up"));
  });

  const run = (node: HTMLElement, channel: string) =>
    node.getAnimations().map((animation) => {
      const frames = (animation.effect as KeyframeEffect).getKeyframes();
      return [frames[0]?.[channel], frames.at(-1)?.[channel]];
    });

  it.each(["full", "reduced"] as const)("glides after a button move (%s motion)", (motion) => {
    const handle = mount(<Tasks motion={motion === "full" ? motion : undefined} />);
    click(handle.container, "Move a down");

    const moved = run(item(handle.container, "a"), "--sui-reorder-list-offset");
    const other = run(item(handle.container, "b"), "--sui-reorder-list-shift");

    expect(moved).toEqual(motion === "full" ? [["-80px", "0px"]] : []);
    expect(other).toEqual(motion === "full" ? [["40px", "0px"]] : []);
  });

  it.each(["full", "reduced"] as const)("glides after a drop (%s motion)", (motion) => {
    const handle = mount(<Tasks motion={motion === "full" ? motion : undefined} />);
    drag(handle.container, "a", 70).drop();

    const moved = run(item(handle.container, "a"), "--sui-reorder-list-offset");

    expect(order(handle.container)).toEqual(["b", "a", "c"]);
    expect(moved).toEqual(motion === "full" ? [["-10px", "0px"]] : []);
  });
});

describe("reorder-list default drawing", () => {
  const buttons = ["handle", "move-up", "move-down"] as const;
  const list = (parts?: Parameters<typeof ReorderList<string>>[0]["parts"]) => (
    <ReorderList
      aria-label="Tasks"
      items={["a"]}
      getKey={(item) => item}
      getLabel={(item) => item}
      moveUpLabel={(name) => `Move ${name} up`}
      moveDownLabel={(name) => `Move ${name} down`}
      parts={parts}
    />
  );

  it("is a part of its own", () => {
    const { container } = mount(list());
    for (const name of buttons) {
      const drawn = queryParts(container, `reorder-list:${name}`)[0]?.children;
      expect(drawn).toHaveLength(1);
      expect(drawn?.[0]?.getAttribute("data-part")).toBe("reorder-list:glyph");
    }
  });

  it("gives way to a child from the app", () => {
    const own = { children: <svg data-own="" /> };
    const { container } = mount(list({ handle: own, moveUp: own, moveDown: own }));
    for (const name of buttons) {
      const drawn = queryParts(container, `reorder-list:${name}`)[0]?.children;
      expect(drawn).toHaveLength(1);
      expect(drawn?.[0]?.hasAttribute("data-own")).toBe(true);
    }
    expect(queryParts(container, "reorder-list:glyph")).toHaveLength(0);
  });
});
