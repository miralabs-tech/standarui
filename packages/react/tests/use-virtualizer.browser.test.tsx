import { useRef } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useVirtualizer } from "../src/use-virtualizer";
import { type Mounted, mount, unmountAll } from "./render-harness";

interface Row {
  readonly id: number;
  readonly height: number;
}

const ROWS: readonly Row[] = Array.from({ length: 200 }, (_, id) => ({
  id,
  height: 20 + (id % 3) * 15,
}));

function List({ rows }: { readonly rows: readonly Row[] }): React.ReactNode {
  const scroller = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    estimateSize: () => 20,
    getScrollElement: () => scroller.current,
    getItemKey: (row) => rows[row]?.id ?? row,
    initialSize: 200,
  });
  return (
    <div ref={scroller} data-testid="scroller" style={{ height: 200, overflow: "auto" }}>
      <div
        {...virtualizer.getContainerProps()}
        style={{ position: "relative", height: "var(--sui-virtual-size)" }}
      >
        {virtualizer.items.map((item) => (
          <div
            key={item.key}
            {...virtualizer.getItemProps(item.index)}
            style={{
              position: "absolute",
              insetInline: 0,
              top: "var(--sui-virtual-start)",
              height: rows[item.index]?.height,
            }}
          >
            {item.key}
          </div>
        ))}
      </div>
    </div>
  );
}

const scroller = (handle: Mounted): HTMLElement =>
  handle.container.querySelector('[data-testid="scroller"]') as HTMLElement;

const mountedRows = (handle: Mounted): HTMLElement[] => [
  ...handle.container.querySelectorAll<HTMLElement>("[data-sui-virtual-item]"),
];

const row = (handle: Mounted, index: number): HTMLElement =>
  handle.container.querySelector(`[data-index="${index}"]`) as HTMLElement;

const totalSize = (handle: Mounted): number =>
  Number.parseFloat(
    (handle.container.querySelector("[data-sui-virtual]") as HTMLElement).style.getPropertyValue(
      "--sui-virtual-size",
    ),
  );

function frames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0))),
    );
  });
}

async function scrollThrough(handle: Mounted): Promise<void> {
  const node = scroller(handle);
  while (node.scrollTop + node.clientHeight < node.scrollHeight - 1) {
    node.scrollTop += 150;
    await frames();
  }
}

beforeAll(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
});

afterEach(() => {
  unmountAll();
});

describe("useVirtualizer", () => {
  it("mounts only the rows near the window, and others after a scroll", async () => {
    const handle = mount(<List rows={ROWS} />);
    await vi.waitFor(() => expect(row(handle, 0)).not.toBeNull());
    expect(mountedRows(handle).length).toBeLessThan(20);
    expect(row(handle, 100)).toBeNull();

    scroller(handle).scrollTop = 2000;

    await vi.waitFor(() => expect(row(handle, 0)).toBeNull());
    expect(mountedRows(handle).length).toBeLessThan(20);
    expect(Number(mountedRows(handle)[0]?.dataset.index)).toBeGreaterThan(30);
  });

  it("moves the rows after one measured taller", async () => {
    const handle = mount(<List rows={ROWS} />);
    await vi.waitFor(() => expect(row(handle, 3)?.getBoundingClientRect().height).toBe(20));
    const offset = (): number =>
      Number.parseFloat(row(handle, 3).style.getPropertyValue("--sui-virtual-start"));
    await vi.waitFor(() => expect(offset()).toBe(20 + 35 + 50));

    handle.render(<List rows={ROWS.map((r) => (r.id === 1 ? { ...r, height: 95 } : r))} />);

    await vi.waitFor(() => expect(offset()).toBe(20 + 95 + 50));
  });

  it.each([
    [0, 3],
    [100, 103],
  ])("keeps the measured sizes through a filter to rows %i up to %i", async (from, to) => {
    const handle = mount(<List rows={ROWS} />);
    await vi.waitFor(() => expect(row(handle, 0)).not.toBeNull());
    await frames();
    await scrollThrough(handle);
    scroller(handle).scrollTop = 0;
    await frames();
    const before = totalSize(handle);
    expect(before).toBe(ROWS.reduce((sum, r) => sum + r.height, 0));

    handle.render(<List rows={ROWS.slice(from, to)} />);
    await frames();
    handle.render(<List rows={[]} />);
    await frames();
    handle.render(<List rows={ROWS} />);
    await frames();

    expect(totalSize(handle)).toBe(before);
  });
});
