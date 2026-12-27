import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { Button } from "../../../src/components/button/composed";
import type { InputSystem } from "../../../src/nav";
import { NavProvider, useInputSystem } from "../../../src/nav";
import {
  expectNoAxeViolations,
  fire,
  mount,
  queryPart,
  realKey,
  settle,
  unmountAll,
} from "../../render-harness";

const SHEET = `
  [data-part~="button:root"] { display: inline-grid; position: relative; }
  [data-part~="button:label"], [data-part~="button:done-label"] { grid-area: 1 / 1; }
  [data-part~="button:done-label"], [data-done] > [data-part~="button:label"] { opacity: 0; }
  [data-done] > [data-part~="button:done-label"] { opacity: 1; }
  [data-part~="button:loading-indicator"] { position: absolute; inset: 0; }
`;

const sheet = document.createElement("style");
const reasons: unknown[] = [];
const onRejection = (event: PromiseRejectionEvent): void => {
  event.preventDefault();
  reasons.push(event.reason);
};

beforeEach(() => {
  sheet.textContent = SHEET;
  document.head.append(sheet);
  window.addEventListener("unhandledrejection", onRejection);
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  reasons.length = 0;
});

afterEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  unmountAll();
  sheet.remove();
  window.removeEventListener("unhandledrejection", onRejection);
});

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function deferred() {
  let resolve: () => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

function root(container: HTMLElement): HTMLButtonElement {
  const node = queryPart<HTMLButtonElement>(container, "root");
  if (node === null) throw new Error("the button did not render");
  return node;
}

const status = (node: HTMLElement): string | null => node.getAttribute("data-status");

declare module "vitest/browser" {
  interface BrowserCommands {
    mouse: (
      steps: readonly { type: "move" | "down" | "up"; x: number; y: number }[],
    ) => Promise<void>;
  }
}

async function click(node: HTMLElement): Promise<void> {
  const box = node.getBoundingClientRect();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await commands.mouse([
    { type: "move", x, y },
    { type: "down", x, y },
    { type: "up", x, y },
  ]);
}

const HELD = 10_000;

/** Ends the work and leaves the button on its indicator, held long enough for a slow machine. */
async function endWork(node: HTMLElement, work: ReturnType<typeof deferred>): Promise<void> {
  await vi.waitFor(() => expect(node.hasAttribute("data-loading")).toBe(true));
  work.resolve();
  await sleep(20);
  expect(node.hasAttribute("data-loading")).toBe(true);
}

let input: InputSystem | null = null;

function Capture(): React.ReactNode {
  const system = useInputSystem();
  useEffect(() => {
    input = system;
  }, [system]);
  return null;
}

describe("Button action", () => {
  it("never shows the indicator for a 50 ms action", async () => {
    const { container } = mount(<Button action={() => sleep(50)}>Save</Button>);
    const node = root(container);
    let seen = false;
    const observer = new MutationObserver(() => {
      if (node.hasAttribute("data-loading")) seen = true;
    });
    observer.observe(node, { attributes: true });
    node.click();
    await vi.waitFor(() => expect(status(node)).toBe("done"));
    observer.disconnect();
    expect(seen).toBe(false);
  });

  it("keeps the same width idle, pending and done, and the name stays the label", async () => {
    const work = deferred();
    const { container } = mount(
      <Button action={() => work.promise} doneText="Everything has been saved">
        Save
      </Button>,
    );
    const node = root(container);
    const width = (): number => node.getBoundingClientRect().width;
    const idle = width();
    node.click();
    await vi.waitFor(() => expect(node.hasAttribute("data-loading")).toBe(true));
    expect(width()).toBe(idle);
    work.resolve();
    await vi.waitFor(() => expect(status(node)).toBe("done"), { timeout: 2000 });
    expect(width()).toBe(idle);
    expect(queryPart(container, "done-label")?.getAttribute("aria-hidden")).toBe("true");
    expect(queryPart(container, "check-mark:root")?.getAttribute("data-state")).toBe("drawn");
    await expectNoAxeViolations(container);
  });

  it("lets a rejection reach unhandledrejection", async () => {
    const failure = new Error("refused by the server");
    const { container } = mount(<Button action={() => Promise.reject(failure)}>Save</Button>);
    const node = root(container);
    node.click();
    await vi.waitFor(() => expect(reasons).toContain(failure));
    expect(status(node)).toBe("idle");
    expect(node.hasAttribute("aria-busy")).toBe(false);
  });

  it("ignores a second press while pending, and survives an unmount", async () => {
    const work = deferred();
    const action = vi.fn(() => work.promise);
    const handle = mount(
      <Button action={action} doneText="Saved">
        Save
      </Button>,
    );
    const node = root(handle.container);
    node.click();
    node.click();
    expect(action).toHaveBeenCalledTimes(1);
    handle.unmount();
    work.resolve();
    await sleep(20);
    expect(reasons).toEqual([]);
  });

  it("submits its form as before", () => {
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const { container } = mount(
      <form onSubmit={submit}>
        <Button type="submit" action={() => sleep(10)}>
          Send
        </Button>
      </form>,
    );
    root(container).click();
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["an action is pending", { action: () => new Promise<void>(() => {}) }, 1],
    ["it is loading", { loading: true }, 0],
    ["it is disabled and keeps the focus", { disabled: true, focusableWhenDisabled: true }, 0],
  ] as const)("does not send its form while %s", async (_, props, sent) => {
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const { container } = mount(
      <form onSubmit={submit}>
        <input aria-label="name" />
        <Button type="submit" {...props}>
          Send
        </Button>
      </form>,
    );
    root(container).click();
    await vi.waitFor(() => expect(root(container).getAttribute("aria-disabled")).toBe("true"));
    root(container).click();
    expect(submit).toHaveBeenCalledTimes(sent);

    container.querySelector("input")?.focus();
    await realKey("{Enter}");
    expect(submit).toHaveBeenCalledTimes(sent);
  });

  it("does not follow the link it is rendered as while loading", () => {
    const clicks: boolean[] = [];
    const listen = (event: MouseEvent): void => {
      clicks.push(event.defaultPrevented);
      event.preventDefault();
    };
    window.addEventListener("click", listen);
    const link = <a href="#busy">Open</a>;
    const handle = mount(<Button render={link}>Open</Button>);
    root(handle.container).click();
    handle.render(
      <Button render={link} loading>
        Open
      </Button>,
    );
    root(handle.container).click();
    window.removeEventListener("click", listen);
    expect(clicks).toEqual([false, true]);
  });

  it.each([
    ["a mouse click", (node: HTMLElement) => click(node)],
    ["Enter", () => realKey("{Enter}")],
    ["Space", () => realKey(" ")],
  ])("refuses %s while the indicator is held", async (_, activate) => {
    const work = deferred();
    const action = vi.fn(() => work.promise);
    const { container } = mount(
      <Button action={action} loadingMinDuration={HELD}>
        Save
      </Button>,
    );
    const node = root(container);
    node.focus();
    await activate(node);
    expect(action).toHaveBeenCalledTimes(1);
    await endWork(node, work);
    await activate(node);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("refuses the gamepad while the indicator is held", async () => {
    const work = deferred();
    const action = vi.fn(() => work.promise);
    const { container } = mount(
      <NavProvider>
        <Capture />
        <Button action={action} loadingMinDuration={HELD}>
          Save
        </Button>
      </NavProvider>,
    );
    await settle();
    const node = root(container);
    fire(() => node.focus());
    const pressA = (): void =>
      fire(() => {
        input?.emit({ intent: "select", source: "gamepad" });
      });
    pressA();
    expect(action).toHaveBeenCalledTimes(1);
    await endWork(node, work);
    pressA();
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("does not submit its form again while the indicator is held", async () => {
    const work = deferred();
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const { container } = mount(
      <form onSubmit={submit}>
        <Button type="submit" action={() => work.promise} loadingMinDuration={HELD}>
          Send
        </Button>
      </form>,
    );
    const node = root(container);
    await click(node);
    expect(submit).toHaveBeenCalledTimes(1);
    await endWork(node, work);
    await click(node);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("refuses a click on a substituted root while the indicator is held", async () => {
    const work = deferred();
    const action = vi.fn(() => work.promise);
    const { container } = mount(
      <Button nativeButton={false} render={<div />} action={action} loadingMinDuration={HELD}>
        Save
      </Button>,
    );
    const node = root(container);
    await click(node);
    expect(action).toHaveBeenCalledTimes(1);
    await endWork(node, work);
    await click(node);
    expect(action).toHaveBeenCalledTimes(1);
  });
});
