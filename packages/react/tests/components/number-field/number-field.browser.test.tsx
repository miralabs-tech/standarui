import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { FieldErrorText, FieldLabel, FieldRoot } from "../../../src/components/field/field";
import { NumberField } from "../../../src/components/number-field/composed";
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

declare module "vitest/browser" {
  interface BrowserCommands {
    mouse: (
      steps: readonly { type: "move" | "down" | "up"; x: number; y: number }[],
    ) => Promise<void>;
    wheel: (x: number, y: number, deltaX: number, deltaY: number) => Promise<void>;
    takePageFocus: () => Promise<void>;
  }
}

function part<T extends HTMLElement = HTMLElement>(root: ParentNode, name: string): T {
  const node = queryPart<T>(root, `number-field:${name}`);
  if (node === null) throw new Error(`no part "${name}"`);
  return node;
}

const control = (root: ParentNode) => part<HTMLInputElement>(root, "control");
const hidden = (root: ParentNode) => part<HTMLInputElement>(root, "hidden-input");

async function typeOver(node: HTMLInputElement, keys: string): Promise<void> {
  fire(() => {
    node.focus();
    node.select();
  });
  await realKey(keys);
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function centre(node: HTMLElement): { x: number; y: number } {
  const box = node.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

afterEach(() => {
  unmountAll();
});

describe("number-field in React", () => {
  it("names its control and reformats on Tab", async () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      <>
        <NumberField aria-label="Amount" locale="de" onValueChange={onValueChange} />
        <button type="button">after</button>
      </>,
    );
    expect(control(container).getAttribute("aria-label")).toBe("Amount");

    await typeOver(control(container), "1234,5{Tab}");
    expect(control(container).value).toBe("1.234,5");
    expect(control(container).getAttribute("aria-valuetext")).toBe("1.234,5");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith({ value: 1234.5 });
  });

  it("puts the just-typed value in the form Enter submits", async () => {
    const onSubmit = vi.fn();
    const { container } = mount(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(Object.fromEntries(new FormData(event.currentTarget)));
        }}
      >
        <NumberField aria-label="Quantity" name="quantity" defaultValue={1} />
      </form>,
    );

    await typeOver(control(container), "42{Enter}");
    expect(onSubmit).toHaveBeenCalledWith({ quantity: "42" });
  });

  it("goes back to where it started on a form reset", async () => {
    const { container } = mount(
      <form>
        <NumberField aria-label="Quantity" name="quantity" defaultValue={5} />
        <button type="reset">reset</button>
      </form>,
    );
    await typeOver(control(container), "8{Tab}");
    expect(hidden(container).value).toBe("8");

    fire(() => (container.querySelector('[type="reset"]') as HTMLButtonElement).click());
    await settle();
    expect(control(container).value).toBe("5");
    expect(hidden(container).value).toBe("5");
  });

  it("keeps a controlled value that refuses a change", async () => {
    const { container } = mount(<NumberField aria-label="Quantity" name="q" value={5} />);
    await typeOver(control(container), "9{Enter}");
    expect(control(container).value).toBe("5");
    expect(hidden(container).value).toBe("5");
  });

  it("keeps the typed text when the window loses the focus", async () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      <NumberField aria-label="Amount" min={10} onValueChange={onValueChange} />,
    );
    const node = control(container);
    await typeOver(node, "1");
    await commands.takePageFocus();
    // No headless engine sends the blur a real window switch does, with the field still focused.
    fire(() => {
      node.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    await settle();
    expect(node.value).toBe("1");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(node);

    fire(() => {
      node.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    });
    await settle();
    expect(node.value).toBe("1");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("inherits the field and takes its label", () => {
    const { container } = mount(
      <FieldRoot invalid readOnly>
        <FieldLabel>Seats</FieldLabel>
        <NumberField />
        <FieldErrorText>Too many</FieldErrorText>
      </FieldRoot>,
    );
    const node = control(container);
    const label = queryPart(container, "field:label") as HTMLLabelElement;

    expect(label.control).toBe(node);
    expect(node.getAttribute("aria-invalid")).toBe("true");
    expect(node.readOnly).toBe(true);
    expect(node.getAttribute("aria-describedby")).toBe(
      (queryPart(container, "field:error-text") as HTMLElement).id,
    );
  });

  it("ignores a real wheel", async () => {
    const { container } = mount(
      <main style={{ padding: 40 }}>
        <NumberField aria-label="Quantity" defaultValue={5} />
      </main>,
    );
    const node = control(container);
    fire(() => node.focus());
    const at = centre(node);
    await commands.wheel(at.x, at.y, 0, -200);
    await sleep(100);
    expect(node.value).toBe("5");
  });
});

describe("number-field held by a real mouse", () => {
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  afterEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  it("repeats while a trigger is held, and the click ending the hold does not step", async () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      <main style={{ padding: 40 }}>
        <NumberField aria-label="Quantity" defaultValue={0} onValueChange={onValueChange} />
      </main>,
    );
    const up = part(container, "increment-trigger");
    const at = centre(up);
    const now = () => Number(control(container).getAttribute("aria-valuenow"));

    await commands.mouse([
      { type: "down", ...at },
      { type: "up", ...at },
    ]);
    await vi.waitFor(() => expect(now()).toBe(1));

    control(container).focus();
    let reportsAtClick = -1;
    up.addEventListener("click", () => {
      reportsAtClick = onValueChange.mock.calls.length;
    });
    await commands.mouse([{ type: "down", ...at }]);
    await vi.waitFor(() => expect(now()).toBeGreaterThanOrEqual(4));
    await commands.mouse([{ type: "up", ...at }]);
    await sleep(200);

    expect(reportsAtClick).toBeGreaterThanOrEqual(4);
    expect(onValueChange.mock.calls.length).toBe(reportsAtClick);
    expect(document.activeElement).toBe(control(container));
  });

  it("stops repeating at a bound and when the pointer leaves", async () => {
    const { container } = mount(
      <main style={{ padding: 40 }}>
        <NumberField aria-label="Bounded" defaultValue={0} max={2} />
      </main>,
    );
    const at = centre(part(container, "increment-trigger"));
    await commands.mouse([{ type: "down", ...at }]);
    await vi.waitFor(() => expect(control(container).value).toBe("2"), { timeout: 3000 });
    await sleep(200);
    await commands.mouse([{ type: "up", ...at }]);
    expect(control(container).value).toBe("2");

    const down = part(container, "decrement-trigger");
    const to = centre(down);
    await commands.mouse([{ type: "down", ...to }]);
    await commands.mouse([{ type: "move", x: to.x, y: to.y + 200 }]);
    await sleep(600);
    await commands.mouse([{ type: "up", x: to.x, y: to.y + 200 }]);
    expect(control(container).value).toBe("2");
  });
});

describe("number-field on a pad", () => {
  let input: InputSystem | null = null;

  function Capture(): React.ReactNode {
    const system = useInputSystem();
    useEffect(() => {
      input = system;
    }, [system]);
    return null;
  }

  const pad = (intent: "select" | "back" | "moveUp"): void => {
    fire(() => {
      input?.emit({ intent, source: "gamepad" });
    });
  };

  afterEach(() => {
    input = null;
  });

  it("holds on A, commits on A and rewinds on B", async () => {
    const { container } = mount(
      <NavProvider>
        <Capture />
        <NumberField aria-label="Volume" name="volume" defaultValue={5} />
      </NavProvider>,
    );
    await settle();
    const root = part(container, "root");
    fire(() => control(container).focus());

    pad("select");
    expect(root.hasAttribute("data-engaged")).toBe(true);
    pad("moveUp");
    pad("select");
    expect(hidden(container).value).toBe("6");

    pad("select");
    pad("moveUp");
    pad("moveUp");
    expect(hidden(container).value).toBe("8");
    pad("back");
    expect(hidden(container).value).toBe("6");
    expect(root.hasAttribute("data-engaged")).toBe(false);
  });

  it("lets go of a held value when the window loses the focus", async () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      <NavProvider>
        <Capture />
        <NumberField aria-label="Volume" defaultValue={5} onValueChange={onValueChange} />
      </NavProvider>,
    );
    await settle();
    const root = part(container, "root");
    fire(() => control(container).focus());
    pad("select");
    pad("moveUp");
    await commands.takePageFocus();
    fire(() => {
      control(container).dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    await settle();
    expect(root.hasAttribute("data-engaged")).toBe(false);
    expect(control(container).value).toBe("6");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ value: 6 });
  });
});

describe("number-field axe", () => {
  it("passes named by a field and by aria-label", async () => {
    const { container } = mount(
      <main>
        <FieldRoot>
          <FieldLabel>Seats</FieldLabel>
          <NumberField defaultValue={2} min={0} max={9} />
        </FieldRoot>
        <FieldRoot invalid>
          <FieldLabel>Price</FieldLabel>
          <NumberField locale="fr" formatOptions={{ style: "currency", currency: "EUR" }} />
          <FieldErrorText>Required</FieldErrorText>
        </FieldRoot>
        <NumberField aria-label="Quantity" name="quantity" disabled />
      </main>,
    );
    await settle();
    await expectNoAxeViolations(container);
  });
});

describe("number-field default drawing", () => {
  const triggers = ["increment-trigger", "decrement-trigger"] as const;

  it("is a part of its own", () => {
    const { container } = mount(<NumberField aria-label="Amount" />);
    for (const name of triggers) {
      const drawn = part(container, name).children;
      expect(drawn).toHaveLength(1);
      expect(drawn[0]?.getAttribute("data-part")).toBe("number-field:glyph");
    }
  });

  it("gives way to a child from the app", () => {
    const { container } = mount(
      <NumberField
        aria-label="Amount"
        parts={{
          incrementTrigger: { children: <svg data-own="" /> },
          decrementTrigger: { children: <svg data-own="" /> },
        }}
      />,
    );
    for (const name of triggers) {
      const drawn = part(container, name).children;
      expect(drawn).toHaveLength(1);
      expect(drawn[0]?.hasAttribute("data-own")).toBe(true);
    }
    expect(queryPart(container, "number-field:glyph")).toBeNull();
  });

  it("can be replaced by a sheet without touching an icon from the app", () => {
    const own = 'button:has(> [data-part~="number-field:glyph"])';
    const { container } = mount(
      <>
        <style>{`
          ${own} > [data-part~="number-field:glyph"] { display: none; }
          ${own}::before { content: "drawn"; }
        `}</style>
        <NumberField
          aria-label="Amount"
          parts={{ decrementTrigger: { children: <svg data-own="" /> } }}
        />
      </>,
    );
    const increment = part(container, "increment-trigger");
    const decrement = part(container, "decrement-trigger");

    expect(getComputedStyle(part(increment, "glyph")).display).toBe("none");
    expect(getComputedStyle(increment, "::before").content).toBe('"drawn"');
    expect(getComputedStyle(decrement.firstElementChild as Element).display).not.toBe("none");
    expect(getComputedStyle(decrement, "::before").content).toBe("none");
  });
});
