import { act } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import "../../../core/src/site/split-text.css";
import { SplitText, type SplitTextProps } from "../../src/site/split-text";
import { expectNoAxeViolations, mount, unmountAll } from "../render-harness";

declare module "vitest/browser" {
  interface BrowserCommands {
    ariaSnapshot: (selector: string) => Promise<string>;
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
    emulatePrint: (media: "print" | null) => Promise<void>;
  }
}

afterEach(async () => {
  unmountAll();
  document.body.replaceChildren();
  for (const node of document.head.querySelectorAll("style[data-test]")) node.remove();
  await commands.emulateReducedMotion(null);
  await commands.emulatePrint(null);
});

const frames = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

const TEXT = "Every word rises into place";

const title = (props: Partial<SplitTextProps> = {}) => (
  // biome-ignore lint/a11y/useHeadingContent: the component gives the heading its content
  <SplitText render={<h2 style={{ margin: 0 }} />} {...props}>
    {props.children ?? TEXT}
  </SplitText>
);

function scene(tail = true): {
  scroller: HTMLElement;
  root: HTMLElement;
  units: HTMLElement[];
  start: number;
  end: number;
} {
  const view = window.innerHeight;
  const before = tail ? view : view * 2;
  const handle = mount(
    <div style={{ position: "fixed", inset: "0 0 auto 0", height: view, overflow: "auto" }}>
      <div style={{ height: before }} />
      {title()}
      {tail ? <div style={{ height: view * 2 }} /> : null}
    </div>,
  );
  const scroller = handle.container.firstElementChild as HTMLElement;
  const root = scroller.querySelector("h2") as HTMLElement;
  return {
    scroller,
    root,
    units: unitsOf(root),
    start: before - view,
    end: Math.min(0.4 * (view + root.offsetHeight), 0.5 * view),
  };
}

const unitsOf = (root: ParentNode): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>("[data-split-text-unit]"),
];

const visual = (root: ParentNode): HTMLElement =>
  root.querySelector("[aria-hidden]") as HTMLElement;

const opacity = (node: HTMLElement): number => Number.parseFloat(getComputedStyle(node).opacity);

const lowered = (node: HTMLElement): number => {
  const value = getComputedStyle(node).translate;
  return value === "none" ? 0 : Number.parseFloat(value.split(" ")[1] ?? "0");
};

async function scrollTo(scroller: HTMLElement, position: number): Promise<void> {
  scroller.scrollTop = position;
  await frames();
}

function expectShown(units: readonly HTMLElement[]): void {
  for (const unit of units) {
    expect(opacity(unit)).toBe(1);
    expect(lowered(unit)).toBe(0);
  }
}

describe("split-text", () => {
  it("is a heading whose name is the text, once", async () => {
    const handle = mount(title());
    handle.container.id = "split";
    const snapshot = await commands.ariaSnapshot("#split");
    expect(snapshot).toContain("heading");
    expect(snapshot.split(TEXT)).toHaveLength(2);
    expect(visual(handle.container).getAttribute("aria-hidden")).toBe("true");
    await expectNoAxeViolations(handle.container);
  });

  it("splits by word, keeping the separators and a no-break space", () => {
    const text = "  Hello  big\nworld\u00a0! ";
    const { container } = mount(title({ children: text }));
    expect(visual(container).textContent).toBe(text);
    expect(unitsOf(container).map((unit) => unit.textContent)).toEqual([
      "Hello",
      "big",
      "world\u00a0!",
    ]);
  });

  it("splits by character inside words, keeping graphemes whole", () => {
    const family = "\u{1F468}\u200d\u{1F469}\u200d\u{1F467}";
    const { container } = mount(title({ children: `e\u0301t ${family}`, by: "character" }));
    const words = [...container.querySelectorAll("[data-split-text-word]")];
    expect(words.map((word) => unitsOf(word).map((unit) => unit.textContent))).toEqual([
      ["e\u0301", "t"],
      [family],
    ]);
  });

  it("writes the index and the count, and writes them again when the input changes", () => {
    const handle = mount(title({ children: "one two" }));
    const written = (): [string, string[]] => {
      const root = handle.container.querySelector("h2") as HTMLElement;
      return [
        root.style.getPropertyValue("--sui-split-text-count"),
        unitsOf(root).map((unit) => unit.style.getPropertyValue("--sui-split-text-index")),
      ];
    };
    expect(written()).toEqual(["2", ["0", "1"]]);
    act(() => handle.render(title({ children: "one two three" })));
    expect(written()).toEqual(["3", ["0", "1", "2"]]);
    act(() => handle.render(title({ children: "one two", by: "character" })));
    expect(written()).toEqual(["6", ["0", "1", "2", "3", "4", "5"]]);
    expect(renderToString(title({ by: "character" }))).not.toContain("data-split-text-unit style");
    expect(renderToString(<SplitText>{TEXT}</SplitText>)).not.toMatch(/\sstyle=/);
  });

  it("brings the pieces in one after the other, from the start to the end of the range", async () => {
    const { scroller, units, start, end } = scene();
    const first = units[0] as HTMLElement;
    const last = units.at(-1) as HTMLElement;

    await scrollTo(scroller, start);
    for (const unit of units) {
      expect(opacity(unit)).toBe(0);
      expect(lowered(unit)).toBe(16);
    }

    await scrollTo(scroller, start + 4);
    expect(opacity(first)).toBeGreaterThan(0);
    expect(opacity(units[1] as HTMLElement)).toBe(0);

    await scrollTo(scroller, start + end / 2);
    expect(opacity(first)).toBeGreaterThan(opacity(last));
    expect(lowered(first)).toBeLessThan(lowered(last));

    await scrollTo(scroller, start + end - 4);
    expect(opacity(last)).toBeLessThan(1);

    await scrollTo(scroller, start + end + 1);
    expectShown(units);
  });

  it("ends fully shown as the last thing of the page", async () => {
    const { scroller, units } = scene(false);
    await scrollTo(scroller, scroller.scrollHeight);
    expectShown(units);
  });

  it("is tuned by the distance and end variables", async () => {
    const { scroller, root, units, start } = scene();
    root.style.setProperty("--sui-split-text-distance", "40px");
    root.style.setProperty("--sui-split-text-end", "10%");
    await scrollTo(scroller, start);
    expect(lowered(units[0] as HTMLElement)).toBe(40);
    await scrollTo(scroller, start + 0.1 * (window.innerHeight + root.offsetHeight) + 1);
    expectShown(units);
  });

  it("shows everything at once under data-motion, and a nested full turns it back on", async () => {
    const { scroller, root, units, start } = scene();
    scroller.setAttribute("data-motion", "reduced");
    await scrollTo(scroller, start);
    expectShown(units);
    root.setAttribute("data-motion", "full");
    await frames();
    expect(opacity(units[0] as HTMLElement)).toBe(0);
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const { scroller, units, start } = scene();
    await scrollTo(scroller, start);
    expectShown(units);
    scroller.setAttribute("data-motion", "full");
    await frames();
    expect(opacity(units[0] as HTMLElement)).toBe(0);
  });

  it("shows everything in print", async () => {
    const { scroller, units, start } = scene();
    await commands.emulatePrint("print");
    await scrollTo(scroller, start);
    expectShown(units);
  });

  it("loses to an unlayered app rule", async () => {
    const { scroller, units, start } = scene();
    const style = document.createElement("style");
    style.dataset.test = "";
    style.textContent = "[data-split-text-unit] { animation: none; }";
    document.head.append(style);
    await scrollTo(scroller, start);
    expectShown(units);
  });
});
