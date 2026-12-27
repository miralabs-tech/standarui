import { type ReactNode, useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  DialogContent,
  DialogPortal,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
} from "../../../src/components/dialog/dialog";
import { Editable } from "../../../src/components/editable/composed";
import { FieldErrorText, FieldRoot } from "../../../src/components/field/field";
import { Menu } from "../../../src/components/menu/composed";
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
  waitFor,
} from "../../render-harness";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function find<T extends HTMLElement = HTMLElement>(name: string): T | null {
  return queryPart<T>(document.body, name);
}

function part<T extends HTMLElement = HTMLElement>(name: string): T {
  const node = find<T>(name);
  if (node === null) throw new Error(`no part "${name}"`);
  return node;
}

const control = () => part<HTMLInputElement>("editable:control");
const trigger = () => part<HTMLButtonElement>("editable:trigger");

function open(): void {
  fire(() => {
    trigger().focus();
    trigger().click();
  });
}

function deferred() {
  let resolve: () => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const reasons: unknown[] = [];
const onRejection = (event: PromiseRejectionEvent) => {
  event.preventDefault();
  reasons.push(event.reason);
};

beforeEach(() => {
  reasons.length = 0;
  window.addEventListener("unhandledrejection", onRejection);
});

afterEach(() => {
  unmountAll();
  window.removeEventListener("unhandledrejection", onRejection);
});

describe("editable in React", () => {
  it("shows the value in a named button and turns it into a selected field", async () => {
    const onCommit = vi.fn();
    const { container } = mount(
      <main>
        <Editable label="Group name" defaultValue="Work" onCommit={onCommit} />
      </main>,
    );
    expect(trigger().getAttribute("aria-label")).toBe("Group name: Work");
    expect(trigger().textContent).toBe("Work");
    expect(find("editable:control")).toBeNull();
    await expectNoAxeViolations(container);

    open();

    expect(find("editable:trigger")).toBeNull();
    expect(document.activeElement).toBe(control());
    expect(control().getAttribute("aria-label")).toBe("Group name");
    expect([control().selectionStart, control().selectionEnd]).toEqual([0, 4]);
    await expectNoAxeViolations(container);

    await realKey("Home{Enter}");

    expect(onCommit).toHaveBeenCalledExactlyOnceWith({ value: "Home" });
    expect(find("editable:control")).toBeNull();
    expect(trigger().textContent).toBe("Home");
    expect(document.activeElement).toBe(trigger());
  });

  it("opens from a real Enter on the trigger and closes on a real Escape", async () => {
    mount(<Editable label="Group name" defaultValue="Work" />);
    fire(() => trigger().focus());

    await realKey("{Enter}");
    expect(document.activeElement).toBe(control());

    await realKey("Home{Escape}");
    expect(document.activeElement).toBe(trigger());
    expect(trigger().textContent).toBe("Work");
  });

  it("commits on Tab and leaves the focus where the person put it", async () => {
    const onCommit = vi.fn();
    mount(
      <>
        <Editable label="Group name" defaultValue="Work" onCommit={onCommit} />
        <button type="button">after</button>
      </>,
    );
    open();

    await realKey("Home{Tab}");

    expect(onCommit).toHaveBeenCalledExactlyOnceWith({ value: "Home" });
    expect(document.activeElement?.textContent).toBe("after");
  });

  it("is opened from outside under `editOnPress={false}`, and gives the focus back", async () => {
    function App(): ReactNode {
      const [editing, setEditing] = useState(false);
      return (
        <>
          <Editable
            label="Group name"
            defaultValue="Work"
            editOnPress={false}
            editing={editing}
            onEditingChange={(details) => setEditing(details.editing)}
          />
          <button type="button" onClick={() => setEditing(true)}>
            Rename
          </button>
        </>
      );
    }
    const { container } = mount(<App />);
    expect(find("editable:trigger")).toBeNull();
    expect(part("editable:text").textContent).toBe("Work");
    const rename = container.querySelector("button") as HTMLButtonElement;

    for (const keys of ["Home{Enter}", "{Escape}"]) {
      fire(() => rename.focus());
      await realKey("{Enter}");
      expect(document.activeElement).toBe(control());
      await realKey(keys);
      expect(find("editable:control")).toBeNull();
      expect(document.activeElement).toBe(rename);
    }
    expect(part("editable:text").textContent).toBe("Home");
  });

  it("stays open on a rejected save, and closes on a resolved one", async () => {
    let work = deferred();
    mount(<Editable label="Group name" defaultValue="Work" onCommit={() => work.promise} />);
    open();
    await realKey("Home{Enter}");
    expect(control().readOnly).toBe(true);
    expect(control().getAttribute("aria-busy")).toBe("true");
    expect(part("editable:root").hasAttribute("data-saving")).toBe(true);

    const failure = new Error("name taken");
    fire(() => work.reject(failure));
    await waitFor(() => expect(control().readOnly).toBe(false));
    expect(reasons).toContain(failure);
    expect(control().value).toBe("Home");

    work = deferred();
    await realKey("{Enter}");
    fire(() => work.resolve());
    await waitFor(() => expect(find("editable:control")).toBeNull());
    expect(trigger().textContent).toBe("Home");
    expect(document.activeElement).toBe(trigger());
  });

  it("inherits the field around it, and describes the control with its error", () => {
    mount(
      <FieldRoot invalid>
        <Editable label="Group name" defaultEditing />
        <FieldErrorText>Name already taken</FieldErrorText>
      </FieldRoot>,
    );

    expect(control().getAttribute("aria-invalid")).toBe("true");
    expect(control().getAttribute("aria-describedby")).toBe(part("field:error-text").id);
  });

  it("is disabled by the field around it", () => {
    mount(
      <FieldRoot disabled>
        <Editable label="Group name" defaultEditing />
      </FieldRoot>,
    );

    expect(find("editable:control")).toBeNull();
    expect(trigger().disabled).toBe(true);
  });

  it("does not let the focus fall on the body when disabled while editing", async () => {
    const view = mount(
      <>
        <Editable label="Group name" defaultValue="Work" />
        <button type="button">after</button>
      </>,
    );
    open();

    view.render(
      <>
        <Editable label="Group name" defaultValue="Work" disabled />
        <button type="button">after</button>
      </>,
    );
    await settle();

    expect(find("editable:control")).toBeNull();
    expect(document.activeElement).not.toBe(document.body);
  });
});

const ANIMATED = `
  [data-part~="menu:content"][data-state="closed"] { animation: editable-exit 250ms forwards; }
  @keyframes editable-exit { to { opacity: 0; } }
`;

describe("editable opened from a menu", () => {
  const sheet = document.createElement("style");

  beforeEach(() => {
    document.head.append(sheet);
  });

  afterEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    unmountAll();
    sheet.remove();
    sheet.textContent = "";
  });

  function App(props: {
    readonly onCommit: (details: { value: string }) => void;
    readonly menuFirst: boolean;
    readonly modal: boolean;
    readonly flash: boolean;
  }): ReactNode {
    const [editing, setEditing] = useState(false);
    const menu = (
      <Menu
        modal={props.modal}
        selectionFlash={props.flash}
        trigger={<button type="button">Actions</button>}
        items={[{ value: "rename", label: "Rename" }]}
        onSelect={() => setEditing(true)}
      />
    );
    return (
      <>
        {props.menuFirst ? menu : null}
        <Editable
          label="Group name"
          defaultValue="Work"
          editOnPress={false}
          editing={editing}
          onEditingChange={(details) => setEditing(details.editing)}
          onCommit={props.onCommit}
        />
        {props.menuFirst ? null : menu}
      </>
    );
  }

  function start(node: ReactNode): void {
    mount(node);
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  }

  const menuTrigger = () => part<HTMLButtonElement>("menu:trigger");
  const item = () => part("menu:item");

  async function expectHeld(onCommit: () => void): Promise<void> {
    await vi.waitFor(() => expect(document.activeElement).toBe(find("editable:control")), {
      timeout: 3000,
    });
    await sleep(400);
    expect(find("menu:content")).toBeNull();
    expect(document.activeElement).toBe(control());
    expect([control().selectionStart, control().selectionEnd]).toEqual([0, 4]);
    expect(onCommit).not.toHaveBeenCalled();
  }

  for (const animated of [false, true]) {
    for (const [menuFirst, modal, flash] of [
      [true, false, true],
      [false, false, true],
      [true, true, true],
      [false, false, false],
      [true, false, false],
    ] as const) {
      const how = `${animated ? "with" : "without"} an exit animation, menu ${menuFirst ? "before" : "after"}, ${modal ? "modal" : "not modal"}, ${flash ? "flashing" : "no flash"}`;

      it(`ends with the focus in the control, ${how}`, async () => {
        sheet.textContent = animated ? ANIMATED : "";
        const onCommit = vi.fn();
        start(<App onCommit={onCommit} menuFirst={menuFirst} modal={modal} flash={flash} />);
        await userEvent.click(menuTrigger());
        await vi.waitFor(() => expect(find("menu:item")).not.toBeNull());

        await userEvent.click(item());

        await expectHeld(onCommit);

        await userEvent.keyboard("Home{Enter}");
        await vi.waitFor(() => expect(find("editable:control")).toBeNull());
        expect(onCommit).toHaveBeenCalledExactlyOnceWith({ value: "Home" });
        expect(document.activeElement).toBe(menuTrigger());
      });
    }

    it(`keeps the control when the pointer moves over the closing menu, ${animated ? "with" : "without"} an exit animation`, async () => {
      sheet.textContent = animated ? ANIMATED : "";
      const onCommit = vi.fn();
      start(<App onCommit={onCommit} menuFirst modal={false} flash />);
      await userEvent.click(menuTrigger());
      await vi.waitFor(() => expect(find("menu:item")).not.toBeNull());

      await userEvent.click(item());
      const until = performance.now() + 400;
      while (performance.now() < until) {
        find("menu:item")?.dispatchEvent(
          new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }),
        );
        await sleep(20);
      }

      await expectHeld(onCommit);
    });

    it(`is opened by the menu's keyboard, ${animated ? "with" : "without"} an exit animation`, async () => {
      sheet.textContent = animated ? ANIMATED : "";
      const onCommit = vi.fn();
      start(<App onCommit={onCommit} menuFirst modal={false} flash />);
      menuTrigger().focus();
      await userEvent.keyboard("{Enter}");
      await vi.waitFor(() => expect(document.activeElement).toBe(find("menu:item")));

      await userEvent.keyboard("{Enter}");

      await expectHeld(onCommit);
      await userEvent.keyboard("{Escape}");
      await vi.waitFor(() => expect(find("editable:control")).toBeNull());
      expect(document.activeElement).toBe(menuTrigger());
    });
  }
});

describe("editable inside a dialog", () => {
  let input: InputSystem | null = null;

  function Capture(): ReactNode {
    const system = useInputSystem();
    useEffect(() => {
      input = system;
    }, [system]);
    return null;
  }

  afterEach(() => {
    input = null;
  });

  function scene(onDismiss: () => void, onCommit: () => void): ReactNode {
    return (
      <DialogRoot defaultOpen onDismiss={onDismiss}>
        <DialogPortal>
          <DialogPositioner>
            <DialogContent>
              <DialogTitle>Groups</DialogTitle>
              <Editable label="Group name" defaultValue="Work" onCommit={onCommit} />
            </DialogContent>
          </DialogPositioner>
        </DialogPortal>
      </DialogRoot>
    );
  }

  async function ready(): Promise<void> {
    await settle();
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    await sleep(100);
    open();
  }

  for (const provider of [false, true]) {
    const where = provider ? "under a NavProvider" : "without a provider";

    it(`cancels on Escape and keeps the dialog, ${where}`, async () => {
      const onDismiss = vi.fn();
      const onCommit = vi.fn();
      const tree = scene(onDismiss, onCommit);
      mount(provider ? <NavProvider>{tree}</NavProvider> : tree);
      await ready();

      await realKey("Home{Escape}");

      expect(find("editable:control")).toBeNull();
      expect(document.activeElement).toBe(trigger());
      expect(onDismiss).not.toHaveBeenCalled();
      expect(onCommit).not.toHaveBeenCalled();

      await realKey("{Escape}");
      expect(onDismiss).toHaveBeenCalledOnce();
    });
  }

  it("commits on a pad's A and cancels on its B, and keeps the dialog", async () => {
    const onDismiss = vi.fn();
    const onCommit = vi.fn();
    mount(
      <NavProvider>
        <Capture />
        {scene(onDismiss, onCommit)}
      </NavProvider>,
    );
    await ready();
    await realKey("Home");

    fire(() => {
      input?.emit({ intent: "select", source: "gamepad" });
    });
    await settle();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith({ value: "Home" });
    expect(find("editable:control")).toBeNull();

    open();
    fire(() => {
      input?.emit({ intent: "back", source: "gamepad" });
    });
    await settle();
    expect(find("editable:control")).toBeNull();
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
