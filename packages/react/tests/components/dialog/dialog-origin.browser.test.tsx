import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { AlertDialogRoot } from "../../../src/components/alert-dialog";
import {
  DialogCloseTrigger,
  DialogContent,
  DialogPortal,
  DialogPositioner,
  DialogRoot,
  type DialogRootProps,
  DialogTitle,
  DialogTrigger,
} from "../../../src/components/dialog/dialog";
import {
  expectNoAxeViolations,
  fire,
  mount,
  realKey,
  settle,
  unmountAll,
  waitFor,
} from "../../render-harness";

const CSS = `
  [data-part~="dialog:positioner"] { position: fixed; inset: 0; display: grid; place-items: center; }
  [data-part~="dialog:content"] { width: 200px; height: 120px; transform-origin: var(--sui-transform-origin, center); }
  [data-part~="dialog:content"][data-state="open"] { animation: origin-in 10s linear; }
  [data-part~="dialog:content"][data-state="closed"] { animation: origin-out 200ms linear; }
  @keyframes origin-in { from { transform: scale(0.3); } }
  @keyframes origin-out { to { opacity: 0; } }
`;

let sheet: HTMLStyleElement;
beforeAll(() => {
  sheet = document.createElement("style");
  sheet.textContent = CSS;
  document.head.append(sheet);
});
afterAll(() => sheet.remove());
afterEach(() => unmountAll());

const content = (name = "outer"): HTMLElement =>
  document.querySelector<HTMLElement>(`[data-name="${name}"]`) as HTMLElement;

const button = (name: string): HTMLElement =>
  document.querySelector<HTMLElement>(`[data-button="${name}"]`) as HTMLElement;

function expectAimedAt(surface: HTMLElement, opener: HTMLElement): void {
  expect(surface.getAttribute("data-origin")).toBe("trigger");
  const [x, y] = surface.style
    .getPropertyValue("--sui-transform-origin")
    .split(" ")
    .map(Number.parseFloat) as [number, number];
  for (const animation of surface.getAnimations()) animation.cancel();
  const box = surface.getBoundingClientRect();
  const target = opener.getBoundingClientRect();
  expect(Math.abs(box.left + x - (target.left + target.width / 2))).toBeLessThan(2);
  expect(Math.abs(box.top + y - (target.top + target.height / 2))).toBeLessThan(2);
}

function Scene(props: Omit<DialogRootProps, "children">): React.ReactNode {
  return (
    <DialogRoot {...props}>
      <DialogTrigger data-button="trigger" style={{ position: "fixed", left: 20, top: 30 }}>
        Open
      </DialogTrigger>
      <DialogPortal>
        <DialogPositioner>
          <DialogContent data-name="outer">
            <DialogTitle>Title</DialogTitle>
            <DialogCloseTrigger data-button="close">Close</DialogCloseTrigger>
            <DialogRoot>
              <DialogTrigger data-button="inner">More</DialogTrigger>
              <DialogPortal>
                <DialogPositioner>
                  <DialogContent data-name="inner">
                    <DialogTitle>Inner</DialogTitle>
                  </DialogContent>
                </DialogPositioner>
              </DialogPortal>
            </DialogRoot>
          </DialogContent>
        </DialogPositioner>
      </DialogPortal>
    </DialogRoot>
  );
}

async function opened(name?: string): Promise<HTMLElement> {
  await waitFor(() => expect(content(name)?.getAttribute("data-origin")).toBe("trigger"));
  return content(name);
}

describe("dialog origin", () => {
  it("aims at the clicked trigger while the entry animation is scaled", async () => {
    mount(<Scene />);
    fire(() => button("trigger").click());
    expect(content().getAttribute("data-origin")).toBe("trigger");
    expectAimedAt(await opened(), button("trigger"));
    await expectNoAxeViolations(content());
  });

  it("aims at the trigger when opened from the keyboard, in RTL too", async () => {
    mount(
      <div dir="rtl">
        <Scene dir="rtl" />
      </div>,
    );
    button("trigger").focus();
    await realKey("{Enter}");
    expectAimedAt(await opened(), button("trigger"));
  });

  it("aims at a trigger reached by scrolling", async () => {
    mount(
      <div data-button="scroller" style={{ height: 100, overflow: "auto" }}>
        <div style={{ height: 300 }} />
        <DialogRoot>
          <DialogTrigger data-button="trigger">Open</DialogTrigger>
          <DialogPortal>
            <DialogPositioner>
              <DialogContent data-name="outer">
                <DialogTitle>Title</DialogTitle>
              </DialogContent>
            </DialogPositioner>
          </DialogPortal>
        </DialogRoot>
        <div style={{ height: 300 }} />
      </div>,
    );
    button("scroller").scrollTop = 260;
    fire(() => button("trigger").click());
    expectAimedAt(await opened(), button("trigger"));
  });

  it("aims at the focused element when opened by code", async () => {
    const view = mount(
      <>
        <input data-button="field" />
        <Scene open={false} />
      </>,
    );
    button("field").focus();
    view.render(
      <>
        <input data-button="field" />
        <Scene open />
      </>,
    );
    expectAimedAt(await opened(), button("field"));
  });

  it("writes nothing without an opener, with defaultOpen or as a sheet", async () => {
    mount(<Scene defaultOpen />);
    await settle();
    expect(content().hasAttribute("data-origin")).toBe(false);
    unmountAll();

    mount(<Scene presentation="sheet" />);
    fire(() => button("trigger").click());
    await settle();
    expect(content().hasAttribute("data-origin")).toBe(false);
    expect(content().style.getPropertyValue("--sui-transform-origin")).toBe("");
  });

  it("re-measures a trigger that moved on close and drops one that is gone", async () => {
    mount(<Scene />);
    fire(() => button("trigger").click());
    await opened();
    button("trigger").style.left = "300px";
    fire(() => button("close").click());
    await settle();
    expect(content().getAttribute("data-state")).toBe("closed");
    expectAimedAt(content(), button("trigger"));
    await waitFor(() => expect(content()).toBeNull());

    fire(() => button("trigger").click());
    await opened();
    button("trigger").style.display = "none";
    fire(() => button("close").click());
    await settle();
    expect(content().hasAttribute("data-origin")).toBe(false);
  });

  it("aims a nested dialog at its own trigger", async () => {
    mount(<Scene />);
    fire(() => button("trigger").click());
    const outer = await opened();
    for (const animation of outer.getAnimations()) animation.finish();
    fire(() => button("inner").click());
    expectAimedAt(await opened("inner"), button("inner"));
  });

  it("is the alert dialog's too", async () => {
    mount(
      <AlertDialogRoot>
        <DialogTrigger data-button="trigger">Delete</DialogTrigger>
        <DialogPortal>
          <DialogPositioner>
            <DialogContent data-name="outer">
              <DialogTitle>Sure</DialogTitle>
            </DialogContent>
          </DialogPositioner>
        </DialogPortal>
      </AlertDialogRoot>,
    );
    fire(() => button("trigger").click());
    expectAimedAt(await opened(), button("trigger"));
  });
});
