import { describe, expect, it, vi } from "vitest";
import { connect } from "../../../src/components/swipe-actions/swipe-actions.connect";
import { machine } from "../../../src/components/swipe-actions/swipe-actions.machine";
import {
  resistOffset,
  sideOf,
  staysOpen,
} from "../../../src/components/swipe-actions/swipe-actions.math";
import type {
  SwipeActionsApi,
  SwipeActionsSchema,
} from "../../../src/components/swipe-actions/swipe-actions.types";
import { connectWithoutDom, type PlainPropTypes } from "../node-harness";

describe("swipe-actions maths", () => {
  it("names the side by the sign of the travel", () => {
    expect([sideOf(5), sideOf(-5), sideOf(0)]).toEqual(["start", "end", null]);
  });

  it("follows up to the actions, then resists", () => {
    expect(resistOffset(50, 80, 300, true)).toBe(50);
    expect(resistOffset(-180, 80, 300, true)).toBeLessThan(-80);
    expect(resistOffset(-180, 80, 300, true)).toBeGreaterThan(-180);
    expect(resistOffset(100, 0, 300, true)).toBeLessThan(60);
    expect(resistOffset(100, 80, 300, false)).toBe(80);
  });

  it("stays open past 45 % or when thrown towards the actions", () => {
    expect(staysOpen(45, 100, 0)).toBe(true);
    expect(staysOpen(44, 100, 0)).toBe(false);
    expect(staysOpen(10, 100, 0.11)).toBe(true);
    expect(staysOpen(-10, 100, -0.11)).toBe(true);
    expect(staysOpen(90, 100, -0.11)).toBe(false);
    expect(staysOpen(90, 0, 1)).toBe(false);
  });
});

describe("swipe-actions without a DOM", () => {
  it("opens a side, runs an action once and closes", () => {
    const onSelect = vi.fn();
    const onOpenChange = vi.fn();
    const row = connectWithoutDom<SwipeActionsSchema, SwipeActionsApi<PlainPropTypes>>({
      machine,
      connect,
      props: {
        menuLabel: "Actions",
        actions: [{ key: "a", label: "Archive", side: "start", onSelect }],
        onOpenChange,
      },
    });
    row.service.start();

    row.api().openSide("start");
    expect(row.api().getRootProps()["data-state"]).toBe("open");
    expect(row.api().getGroupProps({ side: "start" }).inert).toBe(false);
    expect(row.api().getGroupProps({ side: "end" }).inert).toBe(true);

    row.api().select("a");
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(row.api().open).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([
      [{ open: true, side: "start" }],
      [{ open: false, side: null }],
    ]);

    row.api().select("a");
    expect(onSelect).toHaveBeenCalledTimes(2);
  });
});
