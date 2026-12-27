import { type ReactNode, StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { Combobox, type ComboboxEntry } from "../../../src/components/combobox/composed";
import {
  DialogContent,
  DialogPortal,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
} from "../../../src/components/dialog/dialog";
import { FieldErrorText, FieldLabel, FieldRoot } from "../../../src/components/field/field";
import { NavProvider } from "../../../src/nav";
import {
  expectNoAxeViolations,
  fire,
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
    takePageFocus: () => Promise<void>;
    mouse: (
      steps: readonly { type: "move" | "down" | "up"; x: number; y: number }[],
    ) => Promise<void>;
  }
}

const OPTIONS: readonly ComboboxEntry[] = [
  { value: "re", label: "Réunion" },
  { value: "ci", label: "Côte d'Ivoire" },
  { value: "jp", label: "Japan" },
];

const GROUPED: readonly ComboboxEntry[] = [
  { id: "africa", label: "Africa", options: [{ value: "re", label: "Réunion" }] },
  { id: "asia", label: "Asia", options: [{ value: "jp", label: "Japan" }] },
];

const part = <T extends HTMLElement = HTMLElement>(name: string): T => {
  const node = queryPart<T>(document.body, `combobox:${name}`);
  if (node === null) throw new Error(`no part "${name}"`);
  return node;
};

const control = () => part<HTMLInputElement>("control");
const hidden = () => part<HTMLInputElement>("hidden-input");
const items = () => queryParts(document.body, "combobox:item");
const listShown = () => queryPart(document.body, "combobox:content") !== null;

const item = (label: string): HTMLElement => {
  const node = items().find((candidate) => candidate.textContent === label);
  if (node === undefined) throw new Error(`no item "${label}"`);
  return node;
};

async function typeOver(keys: string): Promise<void> {
  fire(() => {
    control().focus();
    control().select();
  });
  await realKey(keys);
}

async function click(node: HTMLElement): Promise<void> {
  const box = node.getBoundingClientRect();
  const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    await commands.mouse([
      { type: "down", ...at },
      { type: "up", ...at },
    ]);
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  }
  await settle();
}

function inDialog(children: ReactNode, onDismiss: () => void): ReactNode {
  return (
    <DialogRoot defaultOpen onDismiss={onDismiss}>
      <DialogPortal>
        <DialogPositioner>
          <DialogContent>
            <DialogTitle>Trip</DialogTitle>
            {children}
          </DialogContent>
        </DialogPositioner>
      </DialogPortal>
    </DialogRoot>
  );
}

afterEach(() => {
  unmountAll();
});

describe("combobox in React", () => {
  it("mounts the list only while it is open", async () => {
    mount(<Combobox aria-label="Country" options={OPTIONS} />);
    expect(listShown()).toBe(false);
    await typeOver("jap");
    expect(items().map((node) => node.textContent)).toEqual(["Japan"]);
    await realKey("{Escape}");
    await waitFor(() => expect(listShown()).toBe(false));
  });

  it("sizes the open list against the visual viewport, not the window", async () => {
    const viewport = Object.assign(new EventTarget(), { offsetTop: 0, height: 300, scale: 1 });
    const original = Object.getOwnPropertyDescriptor(window, "visualViewport");
    Object.defineProperty(window, "visualViewport", { configurable: true, get: () => viewport });
    try {
      mount(<Combobox aria-label="Country" options={OPTIONS} />);
      await typeOver("o");
      const room = () =>
        Number.parseFloat(
          part("positioner").style.getPropertyValue("--sui-available-height") || "NaN",
        );
      await waitFor(() => {
        expect(room()).toBeLessThanOrEqual(300 - control().getBoundingClientRect().bottom);
      });
    } finally {
      if (original === undefined) Reflect.deleteProperty(window, "visualViewport");
      else Object.defineProperty(window, "visualViewport", original);
    }
  });

  it("chooses with a real click and keeps the focus in the field", async () => {
    const onValueChange = vi.fn();
    mount(
      <main style={{ padding: 40 }}>
        <Combobox aria-label="Country" options={OPTIONS} onValueChange={onValueChange} />
      </main>,
    );
    await typeOver("o");
    const blurred = vi.fn();
    control().addEventListener("blur", blurred);

    await click(item("Côte d'Ivoire"));

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ value: "ci" });
    expect(control().value).toBe("Côte d'Ivoire");
    expect(document.activeElement).toBe(control());
    expect(blurred).not.toHaveBeenCalled();
  });

  it("submits the typed label when a click outside lands on the submit button", async () => {
    const onSubmit = vi.fn();
    mount(
      <form
        style={{ padding: 40 }}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(Object.fromEntries(new FormData(event.currentTarget)));
        }}
      >
        <button type="submit">Send</button>
        <Combobox aria-label="Country" name="country" options={OPTIONS} />
      </form>,
    );
    await typeOver("reunion");

    await click(document.querySelector('[type="submit"]') as HTMLElement);

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ country: "re" });
    expect(control().value).toBe("Réunion");
  });

  it("puts the chosen value in the form the next Enter submits", async () => {
    const onSubmit = vi.fn();
    mount(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(Object.fromEntries(new FormData(event.currentTarget)));
        }}
      >
        <Combobox aria-label="Country" name="country" options={OPTIONS} />
      </form>,
    );
    await typeOver("jap{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    await realKey("{Enter}");
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ country: "jp" });
  });

  it("keeps a controlled value that refuses a change", async () => {
    mount(<Combobox aria-label="Country" name="c" options={OPTIONS} value="re" />);
    await typeOver("jap{Enter}");
    expect(control().value).toBe("Réunion");
    expect(hidden().value).toBe("re");
  });

  for (const provider of [false, true]) {
    const where = provider ? "under a NavProvider" : "without a provider";

    it(`answers three Escapes in turn inside a dialog, ${where}`, async () => {
      const onDismiss = vi.fn();
      const scene = inDialog(
        <Combobox aria-label="Country" options={OPTIONS} defaultValue="re" />,
        onDismiss,
      );
      mount(provider ? <NavProvider>{scene}</NavProvider> : scene);
      await settle();
      await typeOver("jap");
      expect(listShown()).toBe(true);

      await realKey("{Escape}");
      await waitFor(() => expect(listShown()).toBe(false));
      expect(control().value).toBe("jap");
      expect(onDismiss).not.toHaveBeenCalled();

      await realKey("{Escape}");
      expect(control().value).toBe("Réunion");
      expect(onDismiss).not.toHaveBeenCalled();

      await realKey("{Escape}");
      expect(onDismiss).toHaveBeenCalledOnce();
    });
  }

  it("is reachable by the mouse from inside a modal dialog", async () => {
    const onDismiss = vi.fn();
    mount(inDialog(<Combobox aria-label="Country" options={OPTIONS} />, onDismiss));
    await settle();
    await typeOver("jap");
    const option = item("Japan");
    expect(option.closest('[inert], [aria-hidden="true"]')).toBeNull();

    await click(option);

    expect(control().value).toBe("Japan");
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("keeps the typed text when the window loses the focus", async () => {
    mount(<Combobox aria-label="Country" options={OPTIONS} />);
    await typeOver("reu");
    await commands.takePageFocus();
    // No headless engine sends the blur a real window switch does, with the field still focused.
    fire(() => {
      control().dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    await settle();
    expect(control().value).toBe("reu");
    expect(document.activeElement).toBe(control());
  });

  it("does not say nothing was found while the app is searching", async () => {
    const view = (busy: boolean) => (
      <Combobox aria-label="Country" filter={null} busy={busy} options={[]} />
    );
    const { render } = mount(view(true));
    await typeOver("a");
    expect(queryPart(document.body, "combobox:empty")).toBeNull();
    render(view(false));
    await settle();
    expect(queryPart(document.body, "combobox:empty")).not.toBeNull();
  });

  it("takes the field's label, state and description", () => {
    mount(
      <FieldRoot invalid readOnly>
        <FieldLabel>Country</FieldLabel>
        <Combobox options={OPTIONS} />
        <FieldErrorText>Pick one</FieldErrorText>
      </FieldRoot>,
    );
    const label = queryPart(document.body, "field:label") as HTMLLabelElement;
    expect(label.control).toBe(control());
    expect(control().getAttribute("aria-invalid")).toBe("true");
    expect(control().readOnly).toBe(true);
    expect(control().getAttribute("aria-describedby")).toBe(
      (queryPart(document.body, "field:error-text") as HTMLElement).id,
    );
  });

  it("writes the label of its default value on the server", () => {
    const html = renderToString(
      <StrictMode>
        <Combobox aria-label="Country" options={OPTIONS} defaultValue="re" />
      </StrictMode>,
    );
    expect(html).toContain('value="Réunion"');
  });

  it("does not fill up again while it leaves", async () => {
    const sheet = document.createElement("style");
    sheet.textContent = `@keyframes leave { to { opacity: 0 } }
      [data-part~="combobox:content"][data-state="closed"] { animation: leave 2s }`;
    document.head.append(sheet);
    try {
      mount(<Combobox aria-label="Country" options={OPTIONS} />);
      await typeOver("jap");
      await realKey("{Enter}");
      expect(part("content").getAttribute("data-state")).toBe("closed");
      expect(items().map((node) => node.textContent)).toEqual(["Japan"]);
    } finally {
      sheet.remove();
    }
  });

  it("gives the portalled list the direction of the field", async () => {
    mount(
      <div dir="rtl">
        <Combobox aria-label="Country" options={OPTIONS} />
      </div>,
    );
    await typeOver("jap");
    expect(part("content").getAttribute("dir")).toBe("rtl");
  });
});

describe("combobox axe", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  const cases = [
    { name: "closed", options: OPTIONS, keys: null },
    { name: "open", options: OPTIONS, keys: "o" },
    { name: "open with groups", options: GROUPED, keys: "a" },
    { name: "open and empty", options: OPTIONS, keys: "zzz" },
  ];

  for (const theme of ["light", "dark"]) {
    for (const { name, options, keys } of cases) {
      it(`passes ${name}, ${theme}`, async () => {
        const { container } = mount(
          <main data-sui-theme={theme}>
            <Combobox
              aria-label="Country"
              options={options}
              parts={{ portal: { disabled: true } }}
            />
          </main>,
        );
        if (keys !== null) await typeOver(keys);
        expect(listShown()).toBe(keys !== null);
        await expectNoAxeViolations(container);
      });
    }
  }

  it("passes named by a field, open", async () => {
    const { container } = mount(
      <main>
        <FieldRoot>
          <FieldLabel>Country</FieldLabel>
          <Combobox options={OPTIONS} parts={{ portal: { disabled: true } }} />
        </FieldRoot>
      </main>,
    );
    await typeOver("o");
    await expectNoAxeViolations(container);
  });
});

describe("combobox default drawing", () => {
  it("is a part of its own", () => {
    mount(<Combobox aria-label="Country" options={OPTIONS} />);
    const drawn = part("trigger").children;
    expect(drawn).toHaveLength(1);
    expect(drawn[0]?.getAttribute("data-part")).toBe("combobox:glyph");
  });

  it("gives way to a child from the app", () => {
    mount(
      <Combobox
        aria-label="Country"
        options={OPTIONS}
        parts={{ trigger: { children: <svg data-own="" /> } }}
      />,
    );
    const drawn = part("trigger").children;
    expect(drawn).toHaveLength(1);
    expect(drawn[0]?.hasAttribute("data-own")).toBe(true);
    expect(queryPart(document.body, "combobox:glyph")).toBeNull();
  });
});
