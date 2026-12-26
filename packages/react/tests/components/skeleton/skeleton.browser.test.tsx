import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Skeleton } from "../../../src/components/skeleton/composed";
import { SkeletonBlock } from "../../../src/components/skeleton/skeleton";
import { expectNoAxeViolations, mount, queryPart, unmountAll, waitFor } from "../../render-harness";

const SHEET = `
  [data-part~="skeleton:root"] { display: grid; }
  [data-part~="skeleton:content"], [data-part~="skeleton:placeholder"] { grid-area: 1 / 1; height: 40px; }
`;

function Account({
  loading,
  delay,
  minDuration,
  content = () => "Ada",
}: {
  readonly loading: boolean;
  readonly delay?: number;
  readonly minDuration?: number;
  readonly content?: () => string;
}): React.ReactNode {
  return (
    <main>
      <style>{SHEET}</style>
      <Skeleton
        loading={loading}
        delay={delay}
        minDuration={minDuration}
        label="Loading the account"
        placeholder={<SkeletonBlock lines={2} />}
      >
        {content}
      </Skeleton>
      <p data-after="">after</p>
    </main>
  );
}

function wait(ms: number): Promise<void> {
  return act(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
      }),
  );
}

const state = (container: HTMLElement): string | null =>
  queryPart(container, "root")?.getAttribute("data-state") ?? null;

afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

describe("Skeleton", () => {
  it("never shows a 50 ms load", () => {
    vi.useFakeTimers();
    const onScreen: boolean[] = [];
    const handle = mount(<Account loading />);
    const placeholder = queryPart(handle.container, "placeholder") as HTMLElement;

    onScreen.push(getComputedStyle(placeholder).visibility === "visible");
    act(() => {
      vi.advanceTimersByTime(50);
    });
    onScreen.push(getComputedStyle(placeholder).visibility === "visible");
    handle.render(<Account loading={false} />);

    expect(onScreen).toEqual([false, false]);
    expect(state(handle.container)).toBe("ready");
    expect(queryPart(handle.container, "placeholder")).toBeNull();
    expect(queryPart(handle.container, "status")?.textContent).toBe("");
  });

  it("holds a load that ends just after the delay", () => {
    vi.useFakeTimers();
    const handle = mount(<Account loading delay={30} minDuration={300} />);
    const advance = (ms: number): void => {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    };

    advance(29);
    expect(state(handle.container)).toBe("pending");
    advance(1);
    expect(state(handle.container)).toBe("visible");
    handle.render(<Account loading={false} delay={30} minDuration={300} />);
    expect(state(handle.container)).toBe("settling");
    expect(queryPart(handle.container, "status")?.textContent).toBe("Loading the account");

    advance(299);
    expect(state(handle.container)).toBe("settling");
    advance(1);
    expect(state(handle.container)).toBe("ready");
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(queryPart(handle.container, "placeholder")).toBeNull();
    expect(queryPart(handle.container, "status")?.textContent).toBe("");
  });

  it("does not move what follows between pending, visible and ready", async () => {
    const tops: number[] = [];
    const handle = mount(<Account loading delay={30} minDuration={0} />);
    const top = (): number =>
      (handle.container.querySelector("[data-after]") as HTMLElement).getBoundingClientRect().top;

    tops.push(top());
    await waitFor(() => expect(state(handle.container)).toBe("visible"));
    tops.push(top());
    handle.render(<Account loading={false} delay={30} minDuration={0} />);
    tops.push(top());
    await waitFor(() => expect(queryPart(handle.container, "placeholder")).toBeNull());
    tops.push(top());

    expect(new Set(tops).size).toBe(1);
  });

  it("does not call the children while loading", () => {
    const content = vi.fn(() => "Ada");
    const handle = mount(<Account loading content={content} />);

    expect(content).not.toHaveBeenCalled();
    handle.render(<Account loading={false} content={content} />);
    expect(content).toHaveBeenCalled();
    expect(queryPart(handle.container, "content")?.textContent).toBe("Ada");
  });

  it("passes axe while loading and once ready", async () => {
    const handle = mount(<Account loading delay={0} minDuration={0} />);
    await expectNoAxeViolations(handle.container);

    handle.render(<Account loading={false} delay={0} minDuration={0} />);
    await expectNoAxeViolations(handle.container);
  });

  it("hydrates a server render that starts loading, without a mismatch", async () => {
    const errors = vi.spyOn(console, "error");
    const html = renderToString(<Account loading />);
    const host = document.createElement("div");
    host.innerHTML = html;
    document.body.append(host);

    expect(host.querySelector("[data-part][style]")).toBeNull();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(host, <Account loading />);
    });

    expect(errors).not.toHaveBeenCalled();
    expect((queryPart(host, "placeholder") as HTMLElement).style.visibility).toBe("hidden");
    act(() => root?.unmount());
    host.remove();
    errors.mockRestore();
  });

  it.each([
    ["pending", 1000, false],
    ["settling", 0, true],
  ])("unmounts while %s without a leftover timer or error", async (expected, delay, end) => {
    const errors = vi.spyOn(console, "error");
    const onVisibleChange = vi.fn();
    const view = (loading: boolean): React.ReactNode => (
      <Skeleton
        loading={loading}
        delay={delay}
        minDuration={40}
        onVisibleChange={onVisibleChange}
      />
    );
    const handle = mount(view(true));
    if (end) handle.render(view(false));
    expect(state(handle.container)).toBe(expected);

    handle.unmount();
    await wait(80);

    expect(onVisibleChange).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
