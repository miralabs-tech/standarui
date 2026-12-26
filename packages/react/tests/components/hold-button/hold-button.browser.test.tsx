import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { HoldButton } from "../../../src/components/hold-button/composed";
import { expectNoAxeViolations, mount, queryPart, unmountAll } from "../../render-harness";

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
});

afterEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  unmountAll();
});

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function setup(duration = 300) {
  const onConfirm = vi.fn();
  const handle = mount(
    <main style={{ padding: 40 }}>
      <HoldButton
        duration={duration}
        confirmAgainText="Press again to delete"
        onConfirm={onConfirm}
      >
        Delete the file
      </HoldButton>
    </main>,
  );
  const node = await vi.waitFor(() => {
    const found = queryPart<HTMLButtonElement>(handle.container, "root");
    if (found === null) throw new Error("not rendered");
    return found;
  });
  const box = node.getBoundingClientRect();
  const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const state = (): string | null => node.getAttribute("data-state");
  return { ...handle, node, at, state, onConfirm };
}

describe("HoldButton", () => {
  it("writes its durations for the stylesheet and passes axe", async () => {
    const { node, container } = await setup();
    await vi.waitFor(() =>
      expect(node.style.getPropertyValue("--sui-hold-button-duration")).toBe("300ms"),
    );
    expect(node.style.getPropertyValue("--sui-hold-button-release")).toBe("200ms");
    await expectNoAxeViolations(container);
  });

  it("rewrites the channels when a duration changes after mount", async () => {
    const view = (duration: number, releaseDuration: number) => (
      <HoldButton duration={duration} releaseDuration={releaseDuration}>
        Delete
      </HoldButton>
    );
    const handle = mount(view(300, 200));
    const node = queryPart(handle.container, "root") as HTMLElement;
    const channel = (name: string): string =>
      node.style.getPropertyValue(`--sui-hold-button-${name}`);
    await vi.waitFor(() => expect(channel("duration")).toBe("300ms"));
    handle.render(view(900, 50));
    await vi.waitFor(() => expect(channel("duration")).toBe("900ms"));
    expect(channel("release")).toBe("50ms");
    handle.unmount();
    expect(channel("duration")).toBe("");
  });

  it("confirms once while a real mouse button is still held", async () => {
    const { at, state, onConfirm } = await setup();
    await commands.mouse([{ type: "down", ...at }]);
    await vi.waitFor(() => expect(state()).toBe("confirmed"), { interval: 10 });
    await commands.mouse([{ type: "up", ...at }]);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(state()).toBe("idle"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("only cancels on an early release, never arms", async () => {
    const { at, state, onConfirm } = await setup();
    await commands.mouse([
      { type: "down", ...at },
      { type: "up", ...at },
    ]);
    await sleep(400);
    expect(state()).toBe("idle");
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("cancels when the pointer leaves", async () => {
    // A hold no slow machine can complete before the mouse is out.
    const { node, at, state, onConfirm } = await setup(10_000);
    await commands.mouse([{ type: "down", ...at }]);
    await vi.waitFor(() => expect(state()).toBe("holding"), { interval: 10 });
    await commands.mouse([{ type: "move", x: at.x, y: node.getBoundingClientRect().bottom + 60 }]);
    await sleep(400);
    await commands.mouse([{ type: "up", x: at.x, y: node.getBoundingClientRect().bottom + 60 }]);
    expect(state()).toBe("idle");
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it.each([
    ["Enter", "{Enter>}", "{/Enter}"],
    ["Space", "[Space>]", "[/Space]"],
  ])("is held with %s, key repeat ignored, and never armed", async (_name, down, up) => {
    const { node, state, onConfirm } = await setup();
    node.focus();
    await userEvent.keyboard(down);
    node.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: _name === "Enter" ? "Enter" : " ",
        repeat: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1), { timeout: 2000 });
    await userEvent.keyboard(up);
    await sleep(700);
    await vi.waitFor(() => expect(state()).toBe("idle"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("does not arm from a short key press", async () => {
    const { node, state, onConfirm } = await setup();
    node.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("[Space]");
    await sleep(50);
    expect(state()).toBe("idle");
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("arms on a screen-reader style click and confirms on the second", async () => {
    const { node, state, onConfirm } = await setup();
    node.click();
    await vi.waitFor(() => expect(state()).toBe("armed"));
    expect(onConfirm).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(document.querySelector('[data-sui-live-region="polite"]')?.textContent).toBe(
        "Press again to delete",
      ),
    );
    node.click();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("is held by touch, refuses the context menu, and a scroll cancels it", async () => {
    const { node, at, state, onConfirm } = await setup();
    const touch = (type: string): boolean =>
      node.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 7,
          pointerType: "touch",
          isPrimary: true,
          clientX: at.x,
          clientY: at.y,
        }),
      );
    touch("pointerdown");
    await vi.waitFor(() => expect(state()).toBe("holding"), { interval: 10 });
    const menu = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    node.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
    touch("pointercancel");
    await sleep(400);
    expect(state()).toBe("idle");
    expect(onConfirm).not.toHaveBeenCalled();
    touch("pointerdown");
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1), { timeout: 2000 });
    touch("pointerup");
  });
});
