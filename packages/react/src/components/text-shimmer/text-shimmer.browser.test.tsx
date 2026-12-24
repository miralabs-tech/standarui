import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations, mount, unmountAll } from "../../render-harness";
import { TextShimmer } from "./text-shimmer";

afterEach(() => {
  unmountAll();
  vi.useRealTimers();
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

  it("has no axe violation", async () => {
    const handle = mount(<TextShimmer active>Thinking</TextShimmer>);
    await expectNoAxeViolations(handle.container);
  });
});
