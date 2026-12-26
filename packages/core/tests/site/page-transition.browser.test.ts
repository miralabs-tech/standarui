import { afterEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { lockScroll } from "../../src/a11y/scroll-lock";
import { morphView } from "../../src/effects/morph-view";
import "../../src/site/page-transition.css";
import { emulateReducedMotion } from "../reduced-motion";

const root = document.documentElement;

afterEach(async () => {
  vi.restoreAllMocks();
  root.removeAttribute("data-motion");
  root.style.removeProperty("--sui-page-transition-duration");
  for (const node of document.head.querySelectorAll("style[data-test]")) node.remove();
  await emulateReducedMotion(null);
});

async function read(transition: ViewTransition): Promise<number[]> {
  await transition.ready;
  const durations = document
    .getAnimations()
    .map((animation) => Number(animation.effect?.getComputedTiming().duration));
  transition.skipTransition();
  await transition.finished;
  return [...new Set(durations)];
}

const page = (): Promise<number[]> =>
  read(document.startViewTransition({ update() {}, types: ["sui-page"] }));

function css(text: string): void {
  const style = document.createElement("style");
  style.dataset.test = "";
  style.textContent = text;
  document.head.append(style);
}

interface ViewTransitionRule extends CSSRule {
  readonly navigation: string;
  readonly types: Iterable<string>;
}

const Rule = (globalThis as { CSSViewTransitionRule?: new () => ViewTransitionRule })
  .CSSViewTransitionRule;

function rulesOf(list: CSSRuleList): CSSRule[] {
  return [...list].flatMap((rule) => [
    rule,
    ...("cssRules" in rule ? rulesOf(rule.cssRules as CSSRuleList) : []),
  ]);
}

describe("page-transition", () => {
  it("lasts 300 ms on every animation", async () => {
    expect(await page()).toEqual([300]);
  });

  it("is tuned by the duration variable", async () => {
    root.style.setProperty("--sui-page-transition-duration", "120ms");
    expect(await page()).toEqual([120]);
  });

  it("takes no time under data-motion reduced", async () => {
    root.setAttribute("data-motion", "reduced");
    expect(await page()).toEqual([0]);
  });

  it("follows the system preference, which data-motion full vetoes", async () => {
    root.style.setProperty("--sui-page-transition-duration", "120ms");
    await emulateReducedMotion("reduce");
    expect(await page()).toEqual([0]);
    root.setAttribute("data-motion", "full");
    expect(await page()).toEqual([120]);
  });

  it("keeps the vertical scrollbar of the page, which an unlayered app rule undoes", () => {
    expect(getComputedStyle(document.body).overflowY).toBe("scroll");
    css("body { overflow-y: auto; }");
    expect(getComputedStyle(document.body).overflowY).toBe("auto");
  });

  it("leaves a scroll lock able to stop the page", async () => {
    const tall = document.createElement("div");
    tall.style.height = "300vh";
    document.body.append(tall);
    let received = 0;
    const count = (): void => {
      received += 1;
    };
    window.addEventListener("wheel", count, { capture: true, passive: true });
    // The browser can drop a wheel turn, or the scroll it starts: it is sent again until it has acted.
    const wheel = async (page: "free" | "locked"): Promise<number> => {
      window.scrollTo(0, 0);
      received = 0;
      for (
        let turn = 0;
        turn < 5 && (page === "free" ? window.scrollY : received) === 0;
        turn += 1
      ) {
        await commands.wheel(50, 50, 0, 200);
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      expect(received).toBeGreaterThan(0);
      return window.scrollY;
    };
    let release = (): void => {};
    try {
      expect(await wheel("free")).toBeGreaterThan(0);
      release = lockScroll(document);
      expect(await wheel("locked")).toBe(0);
      release();
      expect(await wheel("free")).toBeGreaterThan(0);
    } finally {
      release();
      window.removeEventListener("wheel", count, { capture: true });
      tall.remove();
      window.scrollTo(0, 0);
    }
  });

  it("leaves a transition without the type to the browser", async () => {
    expect(await read(document.startViewTransition(() => {}))).toEqual([250]);
  });

  it("leaves the transition of morphView to the browser", async () => {
    const start = vi.spyOn(document, "startViewTransition");
    const done = morphView(() => {});
    const transition = start.mock.results[0]?.value as ViewTransition;
    expect(await read(transition)).toEqual([250]);
    await done;
  });

  it.skipIf(!Rule)("opts the page into the transition of a navigation", () => {
    const found = [...document.styleSheets]
      .flatMap((sheet) => rulesOf(sheet.cssRules))
      .filter((rule): rule is ViewTransitionRule => Rule !== undefined && rule instanceof Rule);
    expect(found.map((rule) => [rule.navigation, [...rule.types]])).toEqual([
      ["auto", ["sui-page"]],
    ]);
  });

  it("loses to an unlayered app rule", async () => {
    css(
      "::view-transition-group(*), ::view-transition-image-pair(*), ::view-transition-old(*), ::view-transition-new(*) { animation-duration: 1s; }",
    );
    expect(await page()).toEqual([1000]);
  });
});
