import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterAll, afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import { Listbox, type ListboxComposedProps } from "../../../src/components/listbox/composed";
import { Sidebar, SidebarBlock, SidebarEntry } from "../../../src/components/sidebar";
import {
  expectNoAxeViolations,
  fire,
  mount,
  queryPart,
  queryParts,
  settle,
  twoFrames,
  unmountAll,
  waitFor,
} from "../../render-harness";

// A 10s glide is still running however late the test looks at it; expectOn finishes the animations itself.
const CSS = `
  [data-part~="listbox:content"], [data-part~="sidebar:content"] { position: relative; border: 2px solid; padding: 3px; }
  [data-part~="listbox:content"] { height: 100px; overflow: auto; }
  [data-part~="listbox:item"], [data-part~="sidebar:link"] { display: block; height: 30px; position: relative; }
  [data-part~="listbox:item-group-label"] { display: block; height: 20px; }
  [data-part~="listbox:indicator"], [data-part~="sidebar:indicator"] {
    position: absolute; inset-inline: 0;
    inset-block-start: var(--sui-indicator-offset); block-size: var(--sui-indicator-size);
  }
  [data-part~="listbox:indicator"]:not([data-immediate]), [data-part~="sidebar:indicator"]:not([data-immediate]) {
    transition: inset-block-start 10s linear, block-size 10s linear;
  }
  ul { margin: 0; padding: 0; list-style: none; }
  .folding [data-part~="collapsible:content"] { overflow: hidden; }
  .folding [data-part~="collapsible:content"][data-state="open"]:not([data-immediate]) { animation: unfold 10s linear; }
  .folding [data-part~="collapsible:content"][data-state="closed"] { animation: unfold 10s linear reverse; }
  @keyframes unfold { from { height: 0; } to { height: var(--sui-collapsible-height); } }
`;

let sheet: HTMLStyleElement;
beforeAll(() => {
  sheet = document.createElement("style");
  sheet.textContent = CSS;
  document.head.append(sheet);
});
afterAll(() => sheet.remove());
afterEach(() => unmountAll());

const NAMES = ["a", "b", "c", "d", "e", "f"];
const OPTIONS = NAMES.map((value) => ({ value, label: value.toUpperCase() }));

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function box(container: ParentNode, scope: string): HTMLElement {
  const node = container.querySelector<HTMLElement>(`[data-part~="${scope}:indicator"]`);
  if (node === null) throw new Error("no indicator");
  return node;
}

const row = (container: ParentNode, value: string): HTMLElement =>
  container.querySelector<HTMLElement>(`[data-value="${value}"]`) as HTMLElement;

function expectOn(indicator: HTMLElement, item: Element): void {
  expect(indicator.hidden).toBe(false);
  for (const animation of indicator.getAnimations()) animation.finish();
  const a = indicator.getBoundingClientRect();
  const b = item.getBoundingClientRect();
  expect(Math.abs(a.top - b.top)).toBeLessThan(1);
  expect(Math.abs(a.height - b.height)).toBeLessThan(1);
}

function list(props: Partial<ListboxComposedProps>): React.ReactElement {
  return <Listbox label="Letters" options={OPTIONS} {...props} />;
}

describe("listbox indicator", () => {
  it("is placed at once, glides on a change and snaps on a rapid one", async () => {
    // The rule is a duration: read from a clock the test holds, not from a loaded machine.
    let now = 1000;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => now);
    onTestFinished(() => clock.mockRestore());
    const view = mount(list({ value: ["a"] }));
    const indicator = box(view.container, "listbox");
    expectOn(indicator, row(view.container, "a"));
    expect(indicator.hasAttribute("data-immediate")).toBe(true);

    now += 1000;
    view.render(list({ value: ["c"] }));
    await waitFor(() => expect(indicator.hasAttribute("data-immediate")).toBe(false));
    expect(indicator.getAnimations().length).toBeGreaterThan(0);
    expectOn(indicator, row(view.container, "c"));

    now += 149;
    view.render(list({ value: ["b"] }));
    await waitFor(() => expect(indicator.hasAttribute("data-immediate")).toBe(true));
    expectOn(indicator, row(view.container, "b"));

    now += 150;
    view.render(list({ value: ["a"] }));
    await waitFor(() => expect(indicator.hasAttribute("data-immediate")).toBe(false));
    expectOn(indicator, row(view.container, "a"));
  });

  it("snaps on resize, layout shift and items added or removed", async () => {
    const view = mount(list({ value: ["b"] }));
    const indicator = box(view.container, "listbox");
    await pause(200);
    view.render(list({ value: ["c"] }));
    await waitFor(() => expect(indicator.hasAttribute("data-immediate")).toBe(false));

    row(view.container, "a").style.height = "50px";
    await waitFor(() => expect(indicator.hasAttribute("data-immediate")).toBe(true));
    await waitFor(() => expectOn(indicator, row(view.container, "c")));

    view.render(list({ value: ["c"], options: [{ value: "z", label: "Z" }, ...OPTIONS] }));
    await waitFor(() => expectOn(indicator, row(view.container, "c")));
    expect(indicator.hasAttribute("data-immediate")).toBe(true);
  });

  it("hides with nothing selected, a filtered or a removed item, and returns at once", async () => {
    const view = mount(list({ value: [] }));
    const indicator = box(view.container, "listbox");
    expect(indicator.hidden).toBe(true);

    view.render(list({ value: ["d"] }));
    await waitFor(() => expectOn(indicator, row(view.container, "d")));
    expect(indicator.hasAttribute("data-immediate")).toBe(true);
    await pause(200);

    view.render(list({ value: ["d"], options: OPTIONS.slice(0, 2) }));
    await waitFor(() => expect(indicator.hidden).toBe(true));

    view.render(list({ value: ["d"] }));
    await waitFor(() => expectOn(indicator, row(view.container, "d")));
    expect(indicator.hasAttribute("data-immediate")).toBe(true);

    await pause(200);
    view.render(list({ value: ["a"], options: OPTIONS.filter((option) => option.value !== "d") }));
    await waitFor(() => expectOn(indicator, row(view.container, "a")));
    expect(indicator.hasAttribute("data-immediate")).toBe(true);
  });

  it("scrolls with the list, follows groups and respects a scaled ancestor", async () => {
    const view = mount(
      <div style={{ transform: "scale(0.5)" }}>
        <Listbox
          label="Letters"
          value={["e"]}
          options={[
            { id: "one", label: "One", options: OPTIONS.slice(0, 3) },
            { id: "two", label: "Two", options: OPTIONS.slice(3) },
          ]}
        />
      </div>,
    );
    const indicator = box(view.container, "listbox");
    const content = queryPart(view.container, "content") as HTMLElement;
    expectOn(indicator, row(view.container, "e"));
    content.scrollTop = 60;
    expectOn(indicator, row(view.container, "e"));
  });

  it("leaves the collection alone, passes axe and renders nothing when multiple", async () => {
    const view = mount(list({ defaultValue: ["a"] }));
    await settle();
    const indicator = box(view.container, "listbox");
    expect(indicator.getAttribute("aria-hidden")).toBe("true");
    expect(queryParts(view.container, "item")).toHaveLength(NAMES.length);
    await expectNoAxeViolations(view.container);

    fire(() => row(view.container, "a").focus());
    fire(() => {
      row(view.container, "a").dispatchEvent(
        new KeyboardEvent("keydown", { key: "c", bubbles: true }),
      );
    });
    await waitFor(() => expectOn(indicator, row(view.container, "c")));

    view.render(list({ selectionMode: "multiple" }));
    expect(queryPart(view.container, "indicator")).toBeNull();
    view.render(list({ indicator: false }));
    expect(queryPart(view.container, "indicator")).toBeNull();
  });

  it("leaves no observer behind", () => {
    const live = new Set<object>();
    const spies = [window.ResizeObserver, window.MutationObserver].flatMap((Observer) => [
      vi.spyOn(Observer.prototype, "observe").mockImplementation(function (this: object) {
        live.add(this);
      }),
      vi.spyOn(Observer.prototype, "disconnect").mockImplementation(function (this: object) {
        live.delete(this);
      }),
    ]);
    const view = mount(list({ value: ["a"] }));
    expect(live.size).toBeGreaterThan(0);
    view.unmount();
    expect(live.size).toBe(0);
    for (const spy of spies) spy.mockRestore();
  });

  it("hydrates without a mismatch and then places itself", async () => {
    const errors = vi.spyOn(console, "error");
    const element = list({ id: "h", defaultValue: ["b"] });
    const host = document.createElement("div");
    host.innerHTML = renderToString(element);
    document.body.append(host);
    expect(host.innerHTML).not.toContain("style=");
    const root = await act(async () => hydrateRoot(host, element));
    await waitFor(() => expectOn(box(host, "listbox"), row(host, "b")));
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
    act(() => root.unmount());
    host.remove();
  });
});

function nav(current: string, open?: boolean): React.ReactElement {
  return (
    <Sidebar label="Project" presentation="inline">
      {["one", "two"].map((block, at) => (
        <SidebarBlock
          key={block}
          header={block}
          collapsible
          defaultOpen
          {...(at === 1 && open !== undefined ? { open } : {})}
        >
          {NAMES.slice(at * 3, at * 3 + 3).map((name) => (
            <SidebarEntry
              key={name}
              label={name}
              current={current === name}
              link={<button type="button" data-name={name} />}
            />
          ))}
        </SidebarBlock>
      ))}
    </Sidebar>
  );
}

const entry = (container: ParentNode, name: string): HTMLElement =>
  container.querySelector<HTMLElement>(`[data-name="${name}"]`) as HTMLElement;

describe("sidebar indicator", () => {
  it("follows the current entry across nested blocks and hides in a collapsed one", async () => {
    const view = mount(nav("a"));
    const indicator = box(view.container, "sidebar");
    await waitFor(() => expectOn(indicator, entry(view.container, "a")));
    expect(indicator.hasAttribute("data-immediate")).toBe(true);
    await pause(200);

    view.render(nav("e"));
    await waitFor(() => expect(indicator.hasAttribute("data-immediate")).toBe(false));
    expectOn(indicator, entry(view.container, "e"));

    view.render(nav("e", false));
    await waitFor(() => expect(indicator.hidden).toBe(true));

    view.render(nav("e", true));
    await waitFor(() => expectOn(indicator, entry(view.container, "e")));
    expect(indicator.hasAttribute("data-immediate")).toBe(true);
    await expectNoAxeViolations(view.container);
  });

  it("waits for the entry to be uncovered while its block unfolds", async () => {
    const draw = (open: boolean): React.ReactElement => (
      <div className="folding">{nav("e", open)}</div>
    );
    const view = mount(draw(true));
    const indicator = box(view.container, "sidebar");
    await waitFor(() => expectOn(indicator, entry(view.container, "e")));

    view.render(draw(false));
    await waitFor(() => expect(indicator.hidden).toBe(true));
    const fold = (): HTMLElement | null =>
      view.container.querySelectorAll<HTMLElement>('[data-part~="collapsible:content"]')[1] ?? null;
    for (const animation of fold()?.getAnimations() ?? []) animation.finish();
    await waitFor(() => expect(fold()).toBeNull());

    const errors = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener("error", errors);
    onTestFinished(() => window.removeEventListener("error", errors));
    view.render(draw(true));
    await waitFor(() => expect(fold()?.getAnimations()).toHaveLength(1));
    const unfolding = fold()?.getAnimations()[0] as Animation;
    unfolding.pause();

    const seen: [number, boolean][] = [];
    for (const time of [0, 3000, 6000, 7000, 9000]) {
      unfolding.currentTime = time;
      await twoFrames();
      seen.push([time, !indicator.hidden]);
    }
    expect(seen).toEqual([
      [0, false],
      [3000, false],
      [6000, false],
      [7000, true],
      [9000, true],
    ]);
    expect(indicator.hasAttribute("data-immediate")).toBe(true);
    unfolding.finish();
    await twoFrames();
    expectOn(indicator, entry(view.container, "e"));
    expect(errors.mock.calls.map(([event]) => event.message)).toEqual([]);
  });

  it("snaps when a block above collapses", async () => {
    const view = mount(nav("e"));
    const indicator = box(view.container, "sidebar");
    await waitFor(() => expectOn(indicator, entry(view.container, "e")));
    const first = view.container.querySelector<HTMLElement>(
      '[data-part~="collapsible:trigger"]',
    ) as HTMLElement;
    fire(() => first.click());
    await waitFor(() => expectOn(indicator, entry(view.container, "e")));
    expect(indicator.hasAttribute("data-immediate")).toBe(true);
  });

  it("renders hidden on the server, with no style, and hydrates cleanly", async () => {
    const errors = vi.spyOn(console, "error");
    const element = nav("b");
    const host = document.createElement("div");
    host.innerHTML = renderToString(element);
    document.body.append(host);
    expect(host.innerHTML).not.toContain("style=");
    expect(box(host, "sidebar").hidden).toBe(true);
    const root = await act(async () => hydrateRoot(host, element));
    await waitFor(() => expectOn(box(host, "sidebar"), entry(host, "b")));
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
    act(() => root.unmount());
    host.remove();
  });
});
