import { createInputSystem, type InputSystem } from "@standarx/nav";
import { spatialPlugin } from "@standarx/nav/spatial";
import { act, type CSSProperties, type ReactNode, useState } from "react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { commands, server, userEvent } from "vitest/browser";
import { Board } from "../../../src/components/board/composed";
import {
  DialogContent,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "../../../src/components/dialog";
import {
  expectNoAxeViolations,
  mount,
  queryPart,
  queryParts,
  realKey,
  settle,
  unmountAll,
  waitFor,
} from "../../render-harness";

declare module "vitest/browser" {
  interface BrowserCommands {
    mouse: (
      steps: readonly { type: "move" | "down" | "up"; x: number; y: number }[],
    ) => Promise<void>;
    touch: (
      steps: readonly { type: "start" | "move" | "end"; x: number; y: number }[],
    ) => Promise<void>;
  }
}

const SHEET = `
  @property --sui-board-x { syntax: "<length>"; inherits: false; initial-value: 0px; }
  @property --sui-board-y { syntax: "<length>"; inherits: false; initial-value: 0px; }
  body { margin: 0; }
  ul { margin: 0; padding: 0; list-style: none; min-height: 40px; }
  [data-part~="board:root"] { display: flex; gap: 8px; align-items: flex-start; }
  [data-part~="board:column"] { flex: none; width: 110px; }
  [data-part~="board:column-title"] { margin: 0; height: 20px; font-size: 14px; }
  [data-part~="board:card"] {
    display: flex;
    height: 40px;
    translate: var(--sui-board-x) var(--sui-board-y);
    user-select: none;
  }
  [data-part~="board:card"][data-lifted="pointer"] {
    position: relative;
    z-index: 1;
  }
  [data-part~="board:slot"] { height: var(--sui-board-slot-height); }
  [data-part~="board:handle"] { width: 30px; padding: 0; }
  .scroller { height: 120px; overflow-y: auto; }
  .narrow { width: 200px; overflow-x: auto; }
  .lists [data-part~="board:list"] { height: 100px; overflow-y: auto; }
  .sections [data-part~="board:column"] { height: 130px; overflow-y: auto; }
  .glass [data-part~="board:column"] {
    backdrop-filter: blur(2px);
    -webkit-backdrop-filter: blur(2px);
  }
  .glass [data-part~="board:column"]:has([data-lifted="pointer"]) {
    position: relative;
    z-index: 1;
  }
  [data-part~="board:card"] input { width: 40px; }
  .spaced [data-part~="board:card"], .spaced [data-part~="board:slot"] { margin-bottom: 8px; }
`;

type Columns = { key: string; label: string; items: string[] }[];

const START: Columns = [
  { key: "todo", label: "To do", items: ["a", "b", "c"] },
  { key: "doing", label: "Doing", items: [] },
  { key: "done", label: "Done", items: ["d"] },
];

const onMove = vi.fn();
const onCardClick = vi.fn();
const onInner = vi.fn();

let change: (next: Columns) => void = () => {};

function moved(columns: Columns, key: string, to: string, before: string | null): Columns {
  return columns.map((column) => {
    const items = column.items.filter((item) => item !== key);
    if (column.key === to) {
      items.splice(before === null ? items.length : items.indexOf(before), 0, key);
    }
    return { ...column, items };
  });
}

function Tasks({
  initial = START,
  disabled,
  apply,
  motion,
  dir,
  frame,
  intents,
  content,
  cardStyle,
}: {
  readonly initial?: Columns;
  readonly disabled?: boolean;
  readonly apply?: "refused" | "later";
  readonly motion?: "full" | undefined;
  readonly dir?: "rtl";
  readonly frame?: string | undefined;
  readonly intents?: InputSystem;
  readonly content?: ReactNode;
  readonly cardStyle?: CSSProperties;
}) {
  const [columns, setColumns] = useState(initial);
  change = setColumns;
  return (
    <main data-motion={motion ?? "reduced"} dir={dir}>
      <style>{SHEET}</style>
      <button type="button" data-outside="">
        outside
      </button>
      <div className={frame}>
        <Board
          label="Tasks"
          columns={columns}
          getKey={(item) => item}
          getLabel={(item) => item}
          moveLabel={(name) => `Move ${name}`}
          disabled={disabled}
          intents={intents}
          announceMove={({ phase, label, column, position, total }) =>
            `${phase} ${label}: ${column} ${position}/${total}`
          }
          parts={{ card: { onClick: onCardClick, style: cardStyle } }}
          onMove={(details) => {
            onMove(details);
            const next = () =>
              setColumns((now) => moved(now, details.key, details.to.column, details.before));
            if (apply === "later") setTimeout(next, 30);
            else if (apply !== "refused") next();
          }}
        >
          {(item) => (
            <>
              <span>{item}</span>
              {content ?? (
                <button type="button" data-inner={item} onClick={onInner}>
                  x
                </button>
              )}
            </>
          )}
        </Board>
      </div>
    </main>
  );
}

const card = (root: ParentNode, key: string) =>
  root.querySelector(`li[data-key="${key}"]`) as HTMLElement;
const column = (root: ParentNode, key: string) =>
  root.querySelector(`section[data-key="${key}"]`) as HTMLElement;
const handleOf = (root: ParentNode, key: string) =>
  root.querySelector(`[aria-label="Move ${key}"]`) as HTMLButtonElement;
const cardsIn = (root: ParentNode, key: string) =>
  [...column(root, key).querySelectorAll("li[data-key]")].map(
    (node) => (node as HTMLElement).dataset.key,
  );
const slotAt = (root: ParentNode) => {
  const slot = queryPart(root, "board:slot");
  if (slot === null) return null;
  const next = slot.nextElementSibling as HTMLElement | null;
  return {
    column: slot.closest("section")?.dataset.key,
    before: next?.dataset.key ?? null,
  };
};
const said = () => document.querySelector('[data-sui-live-region="polite"]')?.textContent;
const hush = () => document.querySelector('[data-sui-live-region="polite"]')?.replaceChildren();
const pause = (ms = 80) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

// Paused at birth: a loaded machine can look only after the glide has ended.
function holdAnimations(): void {
  const animate = Element.prototype.animate;
  const spy = vi.spyOn(Element.prototype, "animate").mockImplementation(function (
    this: Element,
    ...args
  ) {
    const animation = animate.apply(this, args);
    animation.pause();
    return animation;
  });
  onTestFinished(() => spy.mockRestore());
}

function focus(root: ParentNode, key: string): HTMLButtonElement {
  const handle = handleOf(root, key);
  act(() => handle.focus());
  return handle;
}

async function real(gesture: () => Promise<unknown>): Promise<void> {
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    await gesture();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    await new Promise((resolve) => setTimeout(resolve, 20));
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  }
  await settle();
}

const centre = (node: Element) => {
  const box = node.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

type Point = { x: number; y: number };

// Engines round where the mouse lands, so a card is held to what the page was told.
const told = { from: { x: 0, y: 0 }, to: { x: 0, y: 0 } };
document.addEventListener("pointerdown", ({ x, y }) => Object.assign(told.from, { x, y }), true);
document.addEventListener("pointermove", ({ x, y }) => Object.assign(told.to, { x, y }), true);

const followed = (node: Element, place: DOMRect) => {
  const box = node.getBoundingClientRect();
  expect(box.left - place.left).toBeCloseTo(told.to.x - told.from.x, 1);
  expect(box.top - place.top).toBeCloseTo(told.to.y - told.from.y, 1);
};

const press = (from: Point) =>
  real(() =>
    commands.mouse([
      { type: "move", ...from },
      { type: "down", ...from },
    ]),
  );
const travel = (to: Point) => real(() => commands.mouse([{ type: "move", ...to }]));
const release = (at: Point) => real(() => commands.mouse([{ type: "up", ...at }]));

const grab = (root: ParentNode, key: string) => centre(card(root, key).querySelector("span")!);

let pointer = 100;

function send(
  node: EventTarget,
  type: string,
  at: Point,
  pointerType: string,
  id = pointer,
  buttons = type === "pointerup" ? 0 : 1,
): void {
  act(() => {
    node.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: id,
        pointerType,
        isPrimary: true,
        button: 0,
        buttons,
        clientX: at.x,
        clientY: at.y,
      }),
    );
  });
}

function synthetic(root: ParentNode, key: string, to: Point, pointerType = "pen") {
  pointer += 1;
  const handle = handleOf(root, key);
  const from = centre(handle);
  send(handle, "pointerdown", from, pointerType);
  send(document, "pointermove", { x: from.x + 6, y: from.y }, pointerType);
  send(document, "pointermove", to, pointerType);
  return {
    drop: () => send(document, "pointerup", to, pointerType),
    cancel: () => send(document, "pointercancel", to, pointerType),
    lost: () => send(document, "pointermove", to, pointerType, pointer, 0),
  };
}

const untouched = (root: ParentNode, key: string) => {
  expect(card(root, key).hasAttribute("data-lifted")).toBe(false);
  expect(card(root, key).style.getPropertyValue("--sui-board-x")).toBe("");
  expect(card(root, key).style.getPropertyValue("--sui-board-y")).toBe("");
  expect(queryPart(root, "board:slot")).toBeNull();
  expect(queryPart(root, "board:root")?.hasAttribute("data-dragging")).toBe(false);
};

afterEach(async () => {
  onMove.mockReset();
  onCardClick.mockReset();
  onInner.mockReset();
  hush();
  unmountAll();
  // A test that fails in the middle of a drag would leave the button down for the next one.
  await commands.mouse([{ type: "up", x: 0, y: 0 }]);
});

describe("Board", () => {
  it("draws a named group of titled columns, a handle on each card", async () => {
    const { container } = mount(<Tasks />);
    const root = queryPart(container, "board:root") as HTMLElement;

    expect(root.getAttribute("role")).toBe("group");
    expect(root.getAttribute("aria-label")).toBe("Tasks");
    const titles = queryParts(container, "board:column-title");
    expect(titles.map((node) => node.textContent)).toEqual(["To do", "Doing", "Done"]);
    expect(column(container, "todo").getAttribute("aria-labelledby")).toBe(titles[0]?.id);
    expect(handleOf(container, "a").type).toBe("button");
    expect(handleOf(container, "a").style.touchAction).toBe("none");
    expect(handleOf(container, "a").firstElementChild?.getAttribute("data-part")).toBe(
      "board:glyph",
    );
    await expectNoAxeViolations(container);
  });
});

describe("Board, with the keyboard", () => {
  it("lifts, moves through the column and drops once", async () => {
    const { container } = mount(<Tasks />);
    focus(container, "a");

    await realKey(" ");

    expect(card(container, "a").getAttribute("data-lifted")).toBe("keyboard");
    expect(queryPart(container, "board:root")?.hasAttribute("data-dragging")).toBe(true);
    expect(column(container, "todo").hasAttribute("data-over")).toBe(true);
    expect(slotAt(container)).toEqual({ column: "todo", before: "b" });
    expect(queryPart(container, "board:slot")?.getAttribute("aria-hidden")).toBe("true");
    expect(queryPart(container, "board:slot")?.getBoundingClientRect().height).toBe(40);
    await waitFor(() => expect(said()).toBe("lifted a: To do 1/3"));
    await expectNoAxeViolations(container);

    await realKey("{ArrowDown}");
    expect(slotAt(container)).toEqual({ column: "todo", before: "c" });
    await waitFor(() => expect(said()).toBe("moved a: To do 2/3"));
    await realKey("{End}");
    expect(slotAt(container)).toEqual({ column: "todo", before: null });
    await realKey("{Home}");
    expect(slotAt(container)).toEqual({ column: "todo", before: "b" });
    await realKey("{ArrowDown}");
    await realKey("{ArrowDown}");
    await realKey("{ArrowUp}");
    expect(onMove).not.toHaveBeenCalled();

    await realKey("{Enter}");

    expect(onMove.mock.calls).toEqual([
      [
        {
          key: "a",
          from: { column: "todo", index: 0 },
          to: { column: "todo", index: 1 },
          before: "c",
        },
      ],
    ]);
    expect(cardsIn(container, "todo")).toEqual(["b", "a", "c"]);
    expect(document.activeElement).toBe(handleOf(container, "a"));
    untouched(container, "a");
    await waitFor(() => expect(said()).toBe("dropped a: To do 2/3"));
  });

  it("goes to the next column, at the same index or the last one", async () => {
    const { container } = mount(<Tasks />);
    focus(container, "c");
    await realKey("{Enter}");

    await realKey("{ArrowRight}");
    expect(column(container, "doing").hasAttribute("data-over")).toBe(true);
    expect(column(container, "todo").hasAttribute("data-over")).toBe(false);
    expect(slotAt(container)).toEqual({ column: "doing", before: null });
    await realKey("{ArrowRight}");
    expect(slotAt(container)).toEqual({ column: "done", before: "d" });
    await realKey(" ");

    expect(onMove.mock.calls[0]?.[0]).toEqual({
      key: "c",
      from: { column: "todo", index: 2 },
      to: { column: "done", index: 0 },
      before: "d",
    });
    expect(cardsIn(container, "done")).toEqual(["c", "d"]);
    expect(document.activeElement).toBe(handleOf(container, "c"));
  });

  it("mirrors left and right in RTL", async () => {
    const { container } = mount(<Tasks dir="rtl" />);
    focus(container, "a");
    await realKey(" ");

    await realKey("{ArrowLeft}");

    expect(slotAt(container)?.column).toBe("doing");
  });

  it("reports nothing when the card lands where it was", async () => {
    const { container } = mount(<Tasks />);
    focus(container, "b");
    await realKey(" ");
    await realKey(" ");

    expect(onMove).not.toHaveBeenCalled();
    untouched(container, "b");
  });

  it("does not lift and drop in a row on a held key", async () => {
    const { container } = mount(<Tasks />);
    focus(container, "a");

    await realKey("{Enter>4/}");
    expect(card(container, "a").getAttribute("data-lifted")).toBe("keyboard");
    await realKey("{ArrowDown}");
    await realKey("{ >4/}");

    expect(onMove).toHaveBeenCalledTimes(1);
    untouched(container, "a");
  });

  it.each(["{Escape}", "{Tab}"])("puts the card back on %s", async (key) => {
    const { container } = mount(<Tasks />);
    focus(container, "a");
    await realKey(" ");
    await realKey("{ArrowDown}");

    await realKey(key);

    expect(onMove).not.toHaveBeenCalled();
    untouched(container, "a");
    await waitFor(() => expect(said()).toBe("cancelled a: To do 1/3"));
  });

  it("puts the card back when the focus leaves, not when the window does", async () => {
    const { container } = mount(<Tasks />);
    const handle = focus(container, "a");
    await realKey(" ");

    act(() => {
      handle.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(card(container, "a").getAttribute("data-lifted")).toBe("keyboard");

    act(() => (container.querySelector("[data-outside]") as HTMLElement).focus());
    untouched(container, "a");
    expect(onMove).not.toHaveBeenCalled();
  });

  it("takes its keys from the page and from a dialog around it", async () => {
    const seen: KeyboardEvent[] = [];
    const listen = (event: KeyboardEvent) => seen.push(event);
    mount(
      <DialogRoot>
        <DialogTrigger>Open</DialogTrigger>
        <DialogPortal disabled>
          <DialogContent>
            <DialogTitle>Board</DialogTitle>
            <Tasks />
          </DialogContent>
        </DialogPortal>
      </DialogRoot>,
    );
    const open = () => queryPart(document, "dialog:content")?.getAttribute("data-state") === "open";
    await real(() => userEvent.click(queryPart(document, "dialog:trigger") as HTMLElement));
    await waitFor(() => expect(open()).toBe(true));
    focus(document, "a");
    window.addEventListener("keydown", listen, { capture: true });
    await realKey(" ");
    seen.length = 0;

    for (const key of ["{ArrowDown}", "{ArrowUp}", "{End}", "{Home}"]) await realKey(key);
    expect(seen.map((event) => event.defaultPrevented)).toEqual([true, true, true, true]);
    await realKey("{Escape}");
    window.removeEventListener("keydown", listen, { capture: true });

    untouched(document, "a");
    expect(open()).toBe(true);
    await realKey("{Escape}");
    await waitFor(() => expect(open()).toBe(false));
  });

  it("lifts from a click that no pointer made, as a screen reader sends it", () => {
    const { container } = mount(<Tasks />);
    const handle = focus(container, "a");

    act(() => handle.click());

    expect(card(container, "a").getAttribute("data-lifted")).toBe("keyboard");
  });

  it("brings the slot into view", async () => {
    const { container } = mount(
      <Tasks
        frame="scroller"
        initial={[{ key: "todo", label: "To do", items: ["a", "b", "c", "e", "f"] }]}
      />,
    );
    const scroller = container.querySelector(".scroller") as HTMLElement;
    focus(container, "a");
    await realKey(" ");

    await realKey("{End}");

    expect(scroller.scrollTop).toBeGreaterThan(0);
    const slot = (queryPart(container, "board:slot") as HTMLElement).getBoundingClientRect();
    expect(slot.bottom).toBeLessThanOrEqual(scroller.getBoundingClientRect().bottom + 1);
  });

  it.each([
    ["disabled", <Tasks key="d" disabled />],
    ["the card leaves", null],
  ])("puts the card back when %s", async (_name, next) => {
    const handle = mount(<Tasks />);
    focus(handle.container, "a");
    await realKey(" ");

    if (next === null) act(() => change(moved(START, "a", "nowhere", null)));
    else handle.render(next);

    expect(queryPart(handle.container, "board:slot")).toBeNull();
    expect(queryPart(handle.container, "board:root")?.hasAttribute("data-dragging")).toBe(false);
    expect(onMove).not.toHaveBeenCalled();
  });

  it("puts the card back when its column leaves", async () => {
    const { container } = mount(<Tasks />);
    focus(container, "d");
    await realKey(" ");

    act(() => change(START.slice(0, 2)));

    expect(queryPart(container, "board:slot")).toBeNull();
    expect(queryPart(container, "board:root")?.hasAttribute("data-dragging")).toBe(false);
  });

  it("keeps the move when another card arrives", async () => {
    const { container } = mount(<Tasks />);
    focus(container, "b");
    await realKey(" ");

    act(() => change(moved(START, "z", "todo", "a")));
    await realKey("{ArrowRight}");
    await realKey(" ");

    expect(onMove.mock.calls[0]?.[0].from).toEqual({ column: "todo", index: 2 });
  });

  it("leaves a refused card where it was, the focus on its handle", async () => {
    const { container } = mount(<Tasks apply="refused" />);
    focus(container, "a");
    await realKey(" ");
    await realKey("{ArrowRight}");
    await realKey(" ");
    await pause();

    expect(cardsIn(container, "todo")).toEqual(["a", "b", "c"]);
    expect(document.activeElement).toBe(handleOf(container, "a"));
    expect(said()).not.toContain("dropped");
    untouched(container, "a");

    const outside = container.querySelector("[data-outside]") as HTMLElement;
    act(() => outside.focus());
    act(() => change(moved(START, "z", "todo", null)));
    await pause();
    expect(document.activeElement).toBe(outside);
  });

  it("focuses the handle and announces once the app applies the move", async () => {
    const { container } = mount(<Tasks apply="later" />);
    focus(container, "a");
    await realKey(" ");
    await realKey("{ArrowRight}");
    await realKey(" ");

    await waitFor(() => expect(said()).toBe("dropped a: Doing 1/1"));

    expect(cardsIn(container, "doing")).toEqual(["a"]);
    expect(document.activeElement).toBe(handleOf(container, "a"));
  });
});

describe("Board, with a gamepad", () => {
  let input: InputSystem | null = null;

  afterEach(() => {
    input?.destroy();
    input = null;
  });

  const pad = (intent: Parameters<InputSystem["emit"]>[0]["intent"]) =>
    act(() => {
      input?.emit({ intent, source: "gamepad" });
    });

  it("lifts and drops with A, moves with the d-pad and keeps the focus", async () => {
    input = createInputSystem({ plugins: [spatialPlugin()] });
    const { container } = mount(<Tasks intents={input} />);
    const handle = focus(container, "a");

    pad("select");
    expect(card(container, "a").getAttribute("data-lifted")).toBe("keyboard");
    pad("moveDown");
    pad("moveRight");
    expect(slotAt(container)).toEqual({ column: "doing", before: null });
    expect(document.activeElement).toBe(handle);
    pad("back");
    untouched(container, "a");
    expect(document.activeElement).toBe(handle);

    pad("select");
    pad("moveRight");
    pad("select");
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(cardsIn(container, "doing")).toEqual(["a"]);
    expect(document.activeElement).toBe(handleOf(container, "a"));
  });

  it("answers the keyboard natively", async () => {
    input = createInputSystem({ plugins: [spatialPlugin()] });
    const { container } = mount(<Tasks intents={input} />);
    focus(container, "a");

    await realKey(" ");
    await realKey("{ArrowDown}");
    expect(slotAt(container)).toEqual({ column: "todo", before: "c" });
    await realKey("{Enter}");

    expect(onMove).toHaveBeenCalledTimes(1);
  });
});

describe("Board, with a mouse", () => {
  it("drags a card by its body to another column, without clicking it", async () => {
    const { container } = mount(<Tasks />);
    const place = card(container, "a").getBoundingClientRect();
    const from = grab(container, "a");
    const over = centre(card(container, "d").querySelector("span")!);
    const to = { x: over.x, y: over.y - 4 };

    await press(from);
    await travel({ x: from.x + 2, y: from.y });
    expect(card(container, "a").hasAttribute("data-lifted")).toBe(false);
    await travel({ x: from.x + 8, y: from.y });
    await travel(to);

    const dragged = card(container, "a");
    expect(dragged.getAttribute("data-lifted")).toBe("pointer");
    expect(column(container, "done").hasAttribute("data-over")).toBe(true);
    expect(slotAt(container)).toEqual({ column: "done", before: "d" });
    const box = dragged.getBoundingClientRect();
    followed(dragged, place);
    expect(box.height).toBeCloseTo(40, 0);
    await expectNoAxeViolations(container);
    expect(onMove).not.toHaveBeenCalled();

    await release(to);

    expect(onMove.mock.calls).toEqual([
      [
        {
          key: "a",
          from: { column: "todo", index: 0 },
          to: { column: "done", index: 0 },
          before: "d",
        },
      ],
    ]);
    expect(cardsIn(container, "done")).toEqual(["a", "d"]);
    expect(onCardClick).not.toHaveBeenCalled();
    untouched(container, "a");
  });

  it("drags by the handle too, into an empty column", async () => {
    const { container } = mount(<Tasks />);
    const from = centre(handleOf(container, "b"));
    const to = centre(column(container, "doing").querySelector("ul")!);

    await press(from);
    await travel({ x: from.x + 8, y: from.y });
    await travel(to);
    // WebKit does not focus a button the mouse presses.
    focus(container, "b");
    await release(to);

    expect(onMove.mock.calls[0]?.[0].to).toEqual({ column: "doing", index: 0 });
    expect(cardsIn(container, "doing")).toEqual(["b"]);
    expect(document.activeElement).toBe(handleOf(container, "b"));
  });

  it("drags another card while one is lifted with the keyboard", async () => {
    const { container } = mount(<Tasks />);
    focus(container, "a");
    await realKey(" ");
    const from = grab(container, "c");
    const to = centre(column(container, "doing").querySelector("ul")!);

    await press(from);
    await travel(to);

    expect(card(container, "a").hasAttribute("data-lifted")).toBe(false);
    expect(card(container, "c").getAttribute("data-lifted")).toBe("pointer");
    await release(to);
    expect(cardsIn(container, "doing")).toEqual(["c"]);
  });

  it("moves down and up in its column", async () => {
    const { container } = mount(<Tasks />);
    const from = grab(container, "a");
    const down = { x: from.x, y: centre(card(container, "c")).y + 4 };

    await press(from);
    await travel({ x: from.x, y: from.y + 8 });
    await travel(down);
    expect(slotAt(container)).toEqual({ column: "todo", before: null });
    await travel({ x: from.x, y: from.y - 4 });
    expect(slotAt(container)?.before).toBe("b");
    await travel(down);
    await release(down);

    expect(cardsIn(container, "todo")).toEqual(["b", "c", "a"]);
  });

  it("leaves a press on a control inside the card to that control", async () => {
    const { container } = mount(<Tasks />);
    const from = centre(container.querySelector('[data-inner="a"]')!);
    const to = centre(column(container, "doing").querySelector("ul")!);

    await press(from);
    await travel(to);
    expect(card(container, "a").hasAttribute("data-lifted")).toBe(false);
    await release(to);

    expect(onMove).not.toHaveBeenCalled();
    await real(() =>
      commands.mouse([
        { type: "down", ...from },
        { type: "up", ...from },
      ]),
    );
    expect(onInner).toHaveBeenCalledTimes(1);
  });

  it("still clicks a card pressed without travel", async () => {
    const { container } = mount(<Tasks />);
    const from = grab(container, "a");

    await press(from);
    await release(from);

    expect(onCardClick).toHaveBeenCalledTimes(1);
  });

  it("puts the card back on Escape", async () => {
    const { container } = mount(<Tasks />);
    const from = grab(container, "a");
    const to = centre(column(container, "doing").querySelector("ul")!);

    await press(from);
    await travel(to);
    await realKey("{Escape}");

    untouched(container, "a");
    await release(to);
    expect(onMove).not.toHaveBeenCalled();
    expect(onCardClick).not.toHaveBeenCalled();
  });

  it("glides from where it was released", async () => {
    holdAnimations();
    const { container } = mount(<Tasks motion="full" />);
    const from = grab(container, "a");
    const middle = centre(column(container, "doing").querySelector("ul")!);
    const to = { x: middle.x, y: middle.y + 10 };

    await press(from);
    await travel(to);
    const released = card(container, "a").getBoundingClientRect();
    await release(to);

    const node = card(container, "a");
    const frames = node.getAnimations().map((animation) => {
      const all = (animation.effect as KeyframeEffect).getKeyframes();
      return Object.keys(all[0] ?? {}).find((name) => name.startsWith("--sui-board-"));
    });
    expect(frames.sort()).toEqual(["--sui-board-x", "--sui-board-y"]);
    for (const animation of node.getAnimations()) {
      animation.pause();
      animation.currentTime = 0;
    }
    expect(node.getBoundingClientRect().left).toBeCloseTo(released.left, 0);
    expect(node.getBoundingClientRect().top).toBeCloseTo(released.top, 0);
  });
});

describe("Board, with a mouse, in columns that scroll", () => {
  const long: Columns = [
    { key: "todo", label: "To do", items: ["a", "b", "c", "e", "f"] },
    { key: "doing", label: "Doing", items: [] },
    { key: "done", label: "Done", items: ["d"] },
  ];
  const listOf = (root: ParentNode, key: string) =>
    column(root, key).querySelector("ul") as HTMLElement;
  const hit = (node: HTMLElement) => {
    const at = centre(node);
    return document.elementFromPoint(at.x, at.y)?.closest("li[data-key]");
  };

  it.each(["lists", "sections", "lists glass"])(
    "shows the dragged card over another column (%s)",
    async (frame) => {
      const { container } = mount(<Tasks frame={frame} initial={long} />);
      const place = card(container, "a").getBoundingClientRect();
      const from = grab(container, "a");
      const over = centre(card(container, "d"));
      const to = { x: over.x - 30, y: over.y - 4 };

      await press(from);
      await travel({ x: from.x + 8, y: from.y });
      await travel(to);

      const dragged = card(container, "a");
      expect(hit(dragged)).toBe(dragged);
      followed(dragged, place);
      await release(to);
      expect(cardsIn(container, "done")).toEqual(["a", "d"]);
    },
  );

  it.each([undefined, "lists"])(
    "leaves the slot at the card's own place at the lift (%s)",
    async (frame) => {
      const { container } = mount(<Tasks frame={frame} initial={long} />);
      const list = listOf(container, "todo");
      list.scrollTop = list.scrollHeight;
      const scrolled = list.scrollTop;
      const place = card(container, "f").getBoundingClientRect();
      const above = card(container, "e").getBoundingClientRect();
      const from = grab(container, "f");

      await press(from);
      await travel({ x: from.x + 8, y: from.y });

      const slot = (queryPart(container, "board:slot") as HTMLElement).getBoundingClientRect();
      expect(slot.top).toBeCloseTo(place.top, 0);
      expect(slot.height).toBeCloseTo(place.height, 0);
      expect(card(container, "e").getBoundingClientRect().top).toBeCloseTo(above.top, 0);
      expect(list.scrollTop).toBe(scrolled);
      followed(card(container, "f"), place);
      expect(card(container, "f").getBoundingClientRect().width).toBeCloseTo(place.width, 0);
      await release({ x: from.x + 8, y: from.y });
    },
  );

  const inline = (node: HTMLElement) =>
    [
      "position",
      "left",
      "top",
      "width",
      "height",
      "box-sizing",
      "margin-top",
      "margin-right",
      "margin-bottom",
      "margin-left",
    ].map((name) => node.style.getPropertyValue(name));

  it.each(["a drop", "a drop in place", "Escape", "the card leaving", "an unmount"])(
    "gives the card its inline styles back after %s",
    async (how) => {
      const handle = mount(<Tasks cardStyle={{ width: "100px", marginLeft: "3px" }} />);
      const node = card(handle.container, "a");
      const before = inline(node);
      const from = grab(handle.container, "a");
      const away = centre(column(handle.container, "doing").querySelector("ul")!);
      const to = how === "a drop in place" ? { x: from.x + 8, y: from.y } : away;

      await press(from);
      await travel({ x: from.x + 8, y: from.y });
      await travel(to);
      expect(node.style.position).toBe("fixed");

      if (how === "Escape") await realKey("{Escape}");
      if (how === "the card leaving") act(() => change(moved(START, "a", "nowhere", null)));
      if (how === "an unmount") handle.unmount();
      await release(to);

      expect(inline(node)).toEqual(before);
    },
  );

  it("glides from where it was released when it goes back under its own slot", async () => {
    holdAnimations();
    const { container } = mount(<Tasks motion="full" frame="spaced" />);
    const from = grab(container, "c");
    const to = { x: from.x + 20, y: centre(card(container, "a")).y - 6 };

    await press(from);
    await travel({ x: from.x + 8, y: from.y });
    await travel(to);
    expect(slotAt(container)?.before).toBe("a");
    const released = card(container, "c").getBoundingClientRect();
    await realKey("{Escape}");

    const node = card(container, "c");
    expect(node.getAnimations().length).toBeGreaterThan(0);
    for (const animation of node.getAnimations()) {
      animation.pause();
      animation.currentTime = 0;
    }
    expect(node.getBoundingClientRect().left).toBeCloseTo(released.left, 0);
    expect(node.getBoundingClientRect().top).toBeCloseTo(released.top, 0);
    await release(to);
  });

  it.each([
    [
      "a link",
      <a key="c" href="#card">
        go
      </a>,
    ],
    ["a field", <input key="c" aria-label="Note" />],
    [
      "a label",
      <label key="c" htmlFor="none">
        tag
      </label>,
    ],
    [
      "an element with a tabindex",
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the control under test
      <span key="c" tabIndex={0}>
        tab
      </span>,
    ],
    [
      "an editable element",
      <span key="c" contentEditable suppressContentEditableWarning>
        edit
      </span>,
    ],
  ])("does not drag from %s inside the card", async (_name, content) => {
    const { container } = mount(<Tasks content={content} />);
    const control = card(container, "a").lastElementChild!;
    const from = centre(control);
    const to = centre(column(container, "doing").querySelector("ul")!);

    await press(from);
    await travel(to);

    untouched(container, "a");
    await release(to);
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe("Board, with a finger", () => {
  it.skipIf(server.browser !== "chromium")("drags by the handle only", async () => {
    const { container } = mount(<Tasks />);
    const body = grab(container, "a");
    const to = centre(column(container, "doing").querySelector("ul")!);
    const swipe = (from: Point) =>
      real(() =>
        commands.touch([
          { type: "start", ...from },
          { type: "move", x: from.x + 20, y: from.y },
          { type: "move", ...to },
          { type: "end", ...to },
        ]),
      );

    await swipe(body);
    expect(onMove).not.toHaveBeenCalled();
    await swipe(centre(handleOf(container, "a")));

    expect(onMove).toHaveBeenCalledTimes(1);
    expect(cardsIn(container, "doing")).toEqual(["a"]);
  });

  it.each(["touch", "pen"])("does not drag a card's body with a %s", (pointerType) => {
    const { container } = mount(<Tasks />);
    const body = card(container, "a").querySelector("span")!;
    const from = centre(body);
    pointer += 1;
    send(body, "pointerdown", from, pointerType);
    send(document, "pointermove", { x: from.x + 50, y: from.y }, pointerType);

    untouched(container, "a");
    send(document, "pointerup", from, pointerType);
  });

  it.each(["pointercancel", "a second pointer", "a lost release"])(
    "puts the card back on %s",
    (how) => {
      const { container } = mount(<Tasks />);
      const to = centre(column(container, "done"));
      const gesture = synthetic(container, "a", to);
      expect(card(container, "a").getAttribute("data-lifted")).toBe("pointer");

      if (how === "pointercancel") gesture.cancel();
      else if (how === "a lost release") gesture.lost();
      else send(document.body, "pointerdown", to, "touch", pointer + 500);
      gesture.drop();

      expect(onMove).not.toHaveBeenCalled();
      untouched(container, "a");
    },
  );

  it("refuses the browser's own drag while a press is armed", () => {
    const { container } = mount(<Tasks />);
    const body = card(container, "a").querySelector("span")!;
    pointer += 1;
    send(body, "pointerdown", centre(body), "mouse");
    const event = new DragEvent("dragstart", { bubbles: true, cancelable: true });
    act(() => {
      body.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(true);
    send(document, "pointerup", centre(body), "mouse");
  });
});

describe("Board, during a drag", () => {
  it.each([
    ["disabled", <Tasks key="d" disabled />],
    ["the card leaves", null],
  ])("puts the card back when %s", (_name, next) => {
    const handle = mount(<Tasks />);
    const gesture = synthetic(handle.container, "a", centre(column(handle.container, "done")));

    if (next === null) act(() => change(moved(START, "a", "nowhere", null)));
    else handle.render(next);
    gesture.drop();

    expect(onMove).not.toHaveBeenCalled();
    expect(queryPart(handle.container, "board:slot")).toBeNull();
  });

  const column5 = [{ key: "todo", label: "To do", items: ["a", "b", "c", "e", "f", "g"] }];

  // One step per animation frame: no fixed duration covers a slow machine.
  async function settlesAt(read: () => number, end: number): Promise<void> {
    await waitFor(() => expect(read()).toBe(end));
    await pause();
    expect(read()).toBe(end);
  }

  it("scrolls the column's scroller, no further than where it could go", async () => {
    const { container } = mount(<Tasks frame="scroller" initial={column5} />);
    const scroller = container.querySelector(".scroller") as HTMLElement;
    const max = scroller.scrollHeight - scroller.clientHeight;
    const box = scroller.getBoundingClientRect();
    const gesture = synthetic(container, "a", { x: box.left + 40, y: box.bottom - 5 });

    expect(scroller.style.overflowAnchor ?? "none").toBe("none");
    await settlesAt(() => scroller.scrollTop, max);
    gesture.cancel();
  });

  it("scrolls the board sideways, no further than where it could go", async () => {
    const { container } = mount(<Tasks frame="narrow" />);
    const scroller = container.querySelector(".narrow") as HTMLElement;
    const max = scroller.scrollWidth - scroller.clientWidth;
    const box = scroller.getBoundingClientRect();
    const gesture = synthetic(container, "a", {
      x: box.right - 5,
      y: centre(card(container, "a")).y,
    });

    expect(max).toBeGreaterThan(0);
    await waitFor(() => expect(slotAt(container)?.column).toBe("done"));
    await settlesAt(() => scroller.scrollLeft, max);
    expect(slotAt(container)?.column).toBe("done");
    gesture.cancel();
  });

  it("scrolls the board sideways in RTL, towards its end on the left", async () => {
    const { container } = mount(<Tasks frame="narrow" dir="rtl" />);
    const scroller = container.querySelector(".narrow") as HTMLElement;
    const max = scroller.scrollWidth - scroller.clientWidth;
    const box = scroller.getBoundingClientRect();
    const gesture = synthetic(container, "a", {
      x: box.left + 5,
      y: centre(card(container, "a")).y,
    });

    expect(max).toBeGreaterThan(0);
    await waitFor(() => expect(slotAt(container)?.column).toBe("done"));
    await settlesAt(() => scroller.scrollLeft, -max);
    expect(slotAt(container)?.column).toBe("done");
    gesture.cancel();
  });

  it("drags only the board nearest to the card", () => {
    const outer = vi.fn();
    const board = (name: string, key: string, onDrop: () => void, child?: ReactNode) => (
      <Board
        label={name}
        columns={[{ key: `${name}-column`, label: name, items: [key] }]}
        getKey={(item) => item}
        getLabel={(item) => item}
        moveLabel={(item) => `Move ${item}`}
        onMove={onDrop}
      >
        {() => child}
      </Board>
    );
    const { container } = mount(
      <main>{board("Outer", "o", outer, board("Inner", "i", vi.fn()))}</main>,
    );
    const inner = handleOf(container, "i");
    pointer += 1;
    const from = centre(inner);
    send(inner, "pointerdown", from, "pen");
    send(document, "pointermove", { x: from.x + 30, y: from.y }, "pen");

    expect(card(container, "i").getAttribute("data-lifted")).toBe("pointer");
    expect(card(container, "o").hasAttribute("data-lifted")).toBe(false);
    send(document, "pointerup", { x: from.x + 30, y: from.y }, "pen");
  });

  it("unmounts in the middle of a drag", () => {
    const handle = mount(<Tasks />);
    const gesture = synthetic(handle.container, "a", { x: 200, y: 60 });

    handle.unmount();

    expect(() => gesture.drop()).not.toThrow();
    expect(onMove).not.toHaveBeenCalled();
  });

  it("does nothing when disabled", async () => {
    const { container } = mount(<Tasks disabled />);
    synthetic(container, "a", centre(column(container, "done"))).drop();

    expect(handleOf(container, "a").disabled).toBe(true);
    expect(onMove).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });
});
