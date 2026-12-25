import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { TextShimmer } from "../../../src/components/text-shimmer/text-shimmer";
import { expectNoAxeViolations, mount, unmountAll, waitFor } from "../../render-harness";

declare module "vitest/browser" {
  interface BrowserCommands {
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
  }
}

afterEach(async () => {
  unmountAll();
  vi.useRealTimers();
  await commands.emulateReducedMotion(null);
});

const root = (container: HTMLElement): HTMLElement => container.firstElementChild as HTMLElement;

const advance = (ms: number): void => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

describe("TextShimmer", () => {
  it("stops itself after 5 s and restarts when active goes off then on", () => {
    vi.useFakeTimers();
    const handle = mount(<TextShimmer active>Thinking</TextShimmer>);
    const node = root(handle.container);
    expect(node.textContent).toBe("Thinking");
    expect(node.getAttribute("data-state")).toBe("active");
    advance(4999);
    expect(node.getAttribute("data-state")).toBe("active");
    advance(1);
    expect(node.getAttribute("data-state")).toBe("still");
    handle.render(<TextShimmer active={false}>Thinking</TextShimmer>);
    handle.render(<TextShimmer active>Thinking</TextShimmer>);
    expect(node.getAttribute("data-state")).toBe("active");
  });

  it("starts no timer when idle or when the app has its own pause", () => {
    vi.useFakeTimers();
    mount(<TextShimmer>Thinking</TextShimmer>);
    const handle = mount(
      <TextShimmer active pauseAfter={null}>
        Thinking
      </TextShimmer>,
    );
    expect(vi.getTimerCount()).toBe(0);
    expect(root(handle.container).getAttribute("data-state")).toBe("active");
  });

  it.each(["reduced", "none"])("stays still under data-motion=%s, and follows it", async (mode) => {
    const handle = mount(
      <div data-motion={mode}>
        <TextShimmer active>Thinking</TextShimmer>
      </div>,
    );
    const host = root(handle.container);
    const node = host.firstElementChild as HTMLElement;
    expect(node.getAttribute("data-state")).toBe("still");
    host.removeAttribute("data-motion");
    await waitFor(() => expect(node.getAttribute("data-state")).toBe("active"));
    host.setAttribute("data-motion", mode);
    await waitFor(() => expect(node.getAttribute("data-state")).toBe("still"));
  });

  it("stays still under the reduced motion media query, which data-motion=full vetoes", async () => {
    await commands.emulateReducedMotion("reduce");
    const handle = mount(<TextShimmer active>Thinking</TextShimmer>);
    const node = root(handle.container);
    expect(node.getAttribute("data-state")).toBe("still");
    await commands.emulateReducedMotion(null);
    await waitFor(() => expect(node.getAttribute("data-state")).toBe("active"));
    await commands.emulateReducedMotion("reduce");
    await waitFor(() => expect(node.getAttribute("data-state")).toBe("still"));
    node.setAttribute("data-motion", "full");
    await waitFor(() => expect(node.getAttribute("data-state")).toBe("active"));
  });

  it("has no axe violation", async () => {
    const handle = mount(<TextShimmer active>Thinking</TextShimmer>);
    await expectNoAxeViolations(handle.container);
  });
});
