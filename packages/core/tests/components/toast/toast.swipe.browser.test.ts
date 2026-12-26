import axe from "axe-core";
import { afterAll, afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import { commands, server } from "vitest/browser";
import { connect } from "../../../src/components/toast/toast.connect";
import { machine } from "../../../src/components/toast/toast.machine";
import { createToaster } from "../../../src/components/toast/toast.store";
import type {
  ToastApi,
  ToastDismissReason,
  Toaster,
  ToasterOptions,
  ToastGroupMachineProps,
  ToastGroupSchema,
  ToastOptions,
} from "../../../src/components/toast/toast.types";
import { createPresence, type Presence } from "../../../src/presence/presence";
import { type ApplyProps, type DomPropTypes, mountMachine, unmountAll } from "../harness";

type Api = ToastApi<DomPropTypes>;

declare module "vitest/browser" {
  interface BrowserCommands {
    touch: (
      steps: readonly { type: "start" | "move" | "end"; x: number; y: number }[],
    ) => Promise<void>;
  }
}

const SHEET = `
  [data-part~="toast:root"] { display: block; box-sizing: border-box; width: 200px; height: 60px; }
  [data-part~="toast:root"][data-state="closed"] { opacity: 0.5; transition: opacity 400ms linear; }
`;
const OFFSET = "--sui-toast-swipe-offset";

let style: HTMLStyleElement;

beforeAll(() => {
  style = document.createElement("style");
  style.textContent = SHEET;
  document.head.append(style);
});

afterAll(() => {
  style.remove();
});

afterEach(() => {
  unmountAll();
  document.documentElement.removeAttribute("data-motion");
});

interface Setup {
  readonly toaster?: ToasterOptions;
  readonly props?: Partial<ToastGroupMachineProps>;
}

function render(setup: Setup = {}) {
  const toaster: Toaster = createToaster({ duration: 60_000, ...setup.toaster });
  const nodes = new Map<string, { node: HTMLElement; presence: Presence }>();
  const clicks = vi.fn();

  const harness = mountMachine<ToastGroupSchema, Api>({
    machine,
    connect,
    html: '<div data-slot="group"></div>',
    id: "s1",
    props: { topLayer: false, ...setup.props, toaster },
    paint(host: HTMLElement, api: Api, apply: ApplyProps): void {
      const group = host.querySelector<HTMLElement>('[data-slot="group"]');
      if (group === null) return;
      apply(group, api.getGroupProps());
      const live = new Set<string>();
      for (const record of api.toasts) {
        live.add(record.id);
        let entry = nodes.get(record.id);
        if (entry === undefined) {
          const node = document.createElement("div");
          node.innerHTML = "<div></div><button></button><button></button>";
          group.append(node);
          const presence = createPresence({
            onExitComplete: () => api.notifyExit(record.id),
            timeout: 600,
          });
          presence.setPresent(true, node);
          entry = { node, presence };
          nodes.set(record.id, entry);
        }
        apply(entry.node, api.getRootProps(record));
        const [title, action, close] = [...entry.node.children];
        if (title === undefined || action === undefined || close === undefined) continue;
        apply(title, api.getTitleProps(record));
        title.textContent = record.title;
        apply(action, api.getActionTriggerProps(record));
        action.textContent = "Undo";
        apply(close, api.getCloseTriggerProps(record));
        close.textContent = "x";
        entry.presence.setPresent(record.status === "visible", entry.node);
      }
      for (const [key, entry] of [...nodes]) {
        if (live.has(key)) continue;
        entry.presence.destroy();
        entry.node.remove();
        nodes.delete(key);
      }
    },
  });

  const reasons: ToastDismissReason[] = [];
  return {
    toaster,
    reasons,
    clicks,
    api: (): Api => harness.api(),
    group: (): HTMLElement => harness.part("group"),
    create(options: Partial<ToastOptions> = {}): string {
      return toaster.create({
        title: "Saved",
        action: { label: "Undo", onClick: clicks, dismissOnClick: false },
        onDismiss: ({ reason }) => reasons.push(reason),
        ...options,
      });
    },
    card(id: string): HTMLElement {
      const node = nodes.get(id)?.node;
      if (node === undefined) throw new Error(`no card for "${id}"`);
      return node;
    },
  };
}

interface Point {
  readonly x?: number;
  readonly y?: number;
  readonly kind?: "touch" | "pen" | "mouse";
  readonly id?: number;
}

function fire(node: Element, type: string, at: number, point: Point = {}): void {
  const id = point.id ?? 1;
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: id,
    pointerType: point.kind ?? "touch",
    isPrimary: id === 1,
    button: 0,
    buttons: type === "pointerup" ? 0 : 1,
    clientX: point.x ?? 0,
    clientY: point.y ?? 0,
  });
  Object.defineProperty(event, "timeStamp", { value: at });
  node.dispatchEvent(event);
}

function hold(node: Element, x: number, kind: Point["kind"] = "touch"): void {
  fire(node, "pointerdown", 0, { x: 0, kind });
  fire(node, "pointermove", 1000, { x, kind });
}

function drop(node: Element, x: number, kind: Point["kind"] = "touch", at = 2000): void {
  fire(node, "pointerup", at, { x, kind });
}

function swipe(node: Element, x: number, kind: Point["kind"] = "touch"): void {
  hold(node, x, kind);
  drop(node, x, kind);
}

function flick(node: Element, x: number): void {
  fire(node, "pointerdown", 0, { x: 0 });
  fire(node, "pointermove", 100, { x });
  drop(node, x, "touch", 100);
}

const offsetOf = (node: HTMLElement): number =>
  Number.parseFloat(node.style.getPropertyValue(OFFSET) || "0");

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("toast swipe — the thresholds", () => {
  it("dismisses at 45 % of the width and comes back below it", () => {
    const scene = render();
    const short = scene.create();
    swipe(scene.card(short), 89);
    expect(scene.reasons).toEqual([]);
    expect(scene.card(short).hasAttribute("data-swiping")).toBe(false);
    expect(offsetOf(scene.card(short))).toBe(0);
    swipe(scene.card(short), 91);
    expect(scene.reasons).toEqual(["swipe"]);
  });

  it("dismisses at 0.11 px/ms and not below", () => {
    const scene = render();
    const id = scene.create();
    flick(scene.card(id), 10);
    expect(scene.reasons).toEqual([]);
    flick(scene.card(id), 12);
    expect(scene.reasons).toEqual(["swipe"]);
  });

  it("is cancelled by a fast flick back", () => {
    const scene = render();
    const card = scene.card(scene.create());
    hold(card, 150);
    fire(card, "pointermove", 1050, { x: 120 });
    drop(card, 120, "touch", 1050);
    expect(scene.reasons).toEqual([]);
  });
});

describe("toast swipe — the direction a placement allows", () => {
  it.each([
    ["top-end", 1, false],
    ["bottom-end", 1, false],
    ["top-start", -1, false],
    ["bottom-start", -1, false],
    ["top", 1, true],
    ["bottom", -1, true],
  ] as const)("%s", (placement, sign, both) => {
    const scene = render({ toaster: { placement } });
    const card = scene.card(scene.create());
    hold(card, -sign * 150);
    const resisted = offsetOf(card);
    drop(card, -sign * 150);
    if (both) {
      expect(resisted).toBe(-sign * 150);
      expect(card.getAttribute("data-swipe-out")).toBe(-sign > 0 ? "end" : "start");
      return;
    }
    expect(Math.abs(resisted)).toBeGreaterThan(0);
    expect(Math.abs(resisted)).toBeLessThan(75);
    expect(scene.reasons).toEqual([]);
    swipe(card, sign * 150);
    expect(scene.reasons).toEqual(["swipe"]);
  });

  it("mirrors the inline axis in RTL, offset and exit side included", () => {
    const scene = render({ props: { dir: "rtl" } });
    const card = scene.card(scene.create());
    swipe(card, 150);
    expect(scene.reasons).toEqual([]);
    swipe(card, -150);
    expect(scene.reasons).toEqual(["swipe"]);
    expect(offsetOf(card)).toBe(150);
    expect(card.getAttribute("data-swipe-out")).toBe("end");
  });

  it("never dismisses a toast that is not closable", () => {
    const scene = render({ toaster: { placement: "top" } });
    const card = scene.card(scene.create({ closable: false }));
    hold(card, 180);
    expect(offsetOf(card)).toBeLessThan(90);
    expect(offsetOf(card)).toBeGreaterThan(0);
    drop(card, 180);
    flick(card, -50);
    expect(scene.reasons).toEqual([]);
  });
});

describe("toast swipe — who can be swiped", () => {
  it("writes the channel and the state while the finger is down", () => {
    const scene = render();
    const card = scene.card(scene.create());
    hold(card, 40, "pen");
    expect(card.hasAttribute("data-swiping")).toBe(true);
    expect(offsetOf(card)).toBe(40);
    drop(card, 40, "pen");
  });

  it("leaves a mouse alone", () => {
    const scene = render();
    const card = scene.card(scene.create());
    swipe(card, 150, "mouse");
    expect(scene.reasons).toEqual([]);
    expect(card.hasAttribute("data-swiping")).toBe(false);
  });

  it("swipes only the front card of a collapsed stack, even as the touch expands it", () => {
    const scene = render();
    const behind = scene.create();
    scene.create();
    scene.group().dispatchEvent(new PointerEvent("pointerenter", { pointerType: "touch" }));
    swipe(scene.card(behind), 150);
    expect(scene.reasons).toEqual([]);
  });

  it("swipes any card of a stack that was already expanded", () => {
    const scene = render();
    const behind = scene.create();
    const front = scene.create();
    scene.card(front).focus();
    scene.group().dispatchEvent(new PointerEvent("pointerenter", { pointerType: "touch" }));
    swipe(scene.card(behind), 150);
    expect(scene.reasons).toEqual(["swipe"]);
  });

  it("swipes any card of a spaced list", () => {
    const scene = render({ toaster: { overlap: false } });
    const behind = scene.create();
    scene.create();
    swipe(scene.card(behind), 150);
    expect(scene.reasons).toEqual(["swipe"]);
  });
});

describe("toast swipe — the clock", () => {
  // The real mouse stays where an earlier file of the same page left it: resting on the
  // region, it would hold the clock on its own.
  const props = { pauseOnInteraction: false };

  it("is held during the gesture and runs again after", async () => {
    const scene = render({ toaster: { duration: 80 }, props });
    const card = scene.card(scene.create());
    hold(card, 30);
    await wait(150);
    expect(scene.reasons).toEqual([]);
    drop(card, 30);
    await vi.waitFor(() => expect(scene.reasons).toEqual(["timeout"]));
  });

  it("is released when the swiped toast is removed mid-gesture, the last one included", async () => {
    const scene = render({ toaster: { duration: 80 }, props });
    const id = scene.create();
    const card = scene.card(id);
    hold(card, 30);
    scene.toaster.remove(id);
    drop(card, 150);
    scene.create({ duration: 80 });
    await vi.waitFor(() => expect(scene.reasons).toEqual(["timeout"]));
  });

  it("follows a toast updated mid-gesture", () => {
    const scene = render();
    const id = scene.create();
    const card = scene.card(id);
    hold(card, 150);
    scene.toaster.update(id, { title: "Sent" });
    drop(card, 150);
    expect(scene.reasons).toEqual(["swipe"]);
  });

  it("lets go of a toast dismissed by something else mid-gesture", () => {
    const scene = render();
    const id = scene.create();
    const card = scene.card(id);
    hold(card, 40);
    scene.toaster.dismiss(id);
    fire(card, "pointermove", 1100, { x: 60 });
    expect(card.hasAttribute("data-swiping")).toBe(false);
    drop(card, 150);
    expect(scene.reasons).toEqual(["programmatic"]);
  });
});

describe("toast swipe — interruptions and buttons", () => {
  it("settles back on pointercancel, the attribute saying so", () => {
    const scene = render();
    const card = scene.card(scene.create());
    hold(card, 150);
    fire(card, "pointercancel", 1100, { x: 150 });
    expect(card.hasAttribute("data-swiping")).toBe(false);
    expect(offsetOf(card)).toBe(0);
    expect(card.getAnimations().length).toBeGreaterThan(0);
    expect(card.hasAttribute("data-settling")).toBe(true);
    expect(scene.reasons).toEqual([]);
  });

  it("settles back on a second finger", () => {
    const scene = render();
    const card = scene.card(scene.create());
    hold(card, 150);
    fire(card, "pointerdown", 1100, { x: 10, id: 2 });
    expect(card.hasAttribute("data-swiping")).toBe(false);
    drop(card, 150);
    expect(scene.reasons).toEqual([]);
  });

  it("keeps the click of a press that did not turn into a drag", () => {
    const scene = render();
    const card = scene.card(scene.create());
    const action = card.children[1] as HTMLButtonElement;
    fire(action, "pointerdown", 0);
    fire(action, "pointerup", 50);
    action.click();
    expect(scene.clicks).toHaveBeenCalledTimes(1);
  });

  it("swallows the click of a drag that started on a button", () => {
    const scene = render();
    const card = scene.card(scene.create());
    const action = card.children[1] as HTMLButtonElement;
    const close = card.children[2] as HTMLButtonElement;
    swipe(action, 30);
    action.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    swipe(close, 30);
    close.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    expect(scene.clicks).not.toHaveBeenCalled();
    expect(scene.reasons).toEqual([]);
  });

  it("hands the focus on, as any dismissal does", () => {
    const scene = render({ toaster: { overlap: false } });
    const next = scene.create();
    const first = scene.create();
    scene.card(first).focus();
    swipe(scene.card(first), 150);
    expect(document.activeElement).toBe(scene.card(next));
  });
});

describe("toast swipe — what the sheet is handed", () => {
  it("leaves the vertical scroll to the browser", () => {
    const scene = render();
    const card = scene.card(scene.create());
    expect(getComputedStyle(card).touchAction).toBe("pan-y");
  });

  it("keeps the offset and the side for the exit", () => {
    const scene = render();
    const card = scene.card(scene.create());
    swipe(card, 130);
    expect(card.getAttribute("data-swipe-out")).toBe("end");
    expect(card.getAttribute("data-state")).toBe("closed");
    expect(offsetOf(card)).toBe(130);
  });

  it.each(["reduced", "none"])("stops at the bound and comes back at once: %s", (motion) => {
    document.documentElement.setAttribute("data-motion", motion);
    const scene = render();
    const card = scene.card(scene.create());
    hold(card, -150);
    expect(offsetOf(card)).toBe(0);
    drop(card, -150);
    hold(card, 50);
    drop(card, 50);
    expect(offsetOf(card)).toBe(0);
    expect(card.getAnimations()).toHaveLength(0);
  });

  it("has no axe violation before or during a swipe", async () => {
    const scene = render();
    const card = scene.card(scene.create());
    const check = async (): Promise<void> => {
      const result = await axe.run(scene.group(), { rules: { region: { enabled: false } } });
      expect(result.violations).toEqual([]);
    };
    await check();
    hold(card, 40);
    await check();
    drop(card, 40);
  });
});

describe("toast swipe — a tap that slips", () => {
  const click = (node: Element): void => {
    node.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
  };
  const slips = [6, -6, 12, -12, 15, -15];

  describe.each(["touch", "pen"] as const)("%s", (kind) => {
    it.each(slips)("presses the action after a slip of %i px", (slip) => {
      const scene = render();
      const card = scene.card(scene.create());
      const action = card.children[1] as HTMLButtonElement;
      hold(action, slip, kind);
      expect(card.hasAttribute("data-swiping")).toBe(false);
      drop(action, slip, kind);
      click(action);
      expect(scene.clicks).toHaveBeenCalledTimes(1);
      expect(scene.reasons).toEqual([]);
    });

    it.each(slips)("presses the close button after a slip of %i px", (slip) => {
      const scene = render();
      const card = scene.card(scene.create());
      const close = card.children[2] as HTMLButtonElement;
      hold(close, slip, kind);
      expect(card.hasAttribute("data-swiping")).toBe(false);
      drop(close, slip, kind);
      click(close);
      expect(scene.reasons).toEqual(["close-trigger"]);
    });

    it.each(slips)("swipes from the title after a slip of %i px", (slip) => {
      const scene = render({ toaster: { placement: "top" } });
      const card = scene.card(scene.create());
      const title = card.children[0] as HTMLElement;
      hold(title, slip, kind);
      expect(card.hasAttribute("data-swiping")).toBe(true);
      drop(title, slip, kind);
    });

    it("swipes a press on the action that travels far, without calling it", () => {
      const scene = render();
      const card = scene.card(scene.create());
      const action = card.children[1] as HTMLButtonElement;
      swipe(action, 150, kind);
      click(action);
      expect(scene.reasons).toEqual(["swipe"]);
      expect(scene.clicks).not.toHaveBeenCalled();
    });
  });

  it.skipIf(server.browser !== "chromium")("presses the action under a real finger", async () => {
    const scene = render();
    const card = scene.card(scene.create());
    const action = card.children[1] as HTMLButtonElement;
    const box = action.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const sent = vi.fn();
    window.addEventListener("click", sent, { capture: true });
    onTestFinished(() => window.removeEventListener("click", sent, { capture: true }));
    // The browser can drop a tap: it is sent again only when no click came out of it.
    for (let tap = 0; tap < 5 && sent.mock.calls.length === 0; tap += 1) {
      await commands.touch([
        { type: "start", x, y },
        { type: "move", x: x + 12, y },
        { type: "end", x: x + 12, y },
      ]);
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    expect(scene.clicks).toHaveBeenCalledTimes(1);
    expect(scene.reasons).toEqual([]);
  });
});
