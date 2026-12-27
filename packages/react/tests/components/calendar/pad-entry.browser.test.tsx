import { type DateValue, toISO } from "@standarui/core/calendar";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ButtonRoot } from "../../../src/components/button/button";
import {
  CalendarCaption,
  CalendarCell,
  CalendarGrid,
  CalendarHeader,
  CalendarNextTrigger,
  CalendarPrevTrigger,
  CalendarRoot,
  CalendarViewTrigger,
  CalendarWeekRow,
  useCalendarContext,
} from "../../../src/components/calendar/calendar";
import type { InputSystem } from "../../../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../../../src/nav";
import {
  fire,
  type Mounted,
  mount,
  realKey,
  settle,
  twoFrames,
  unmountAll,
} from "../../render-harness";

const SELECTED: DateValue = { year: 2026, month: 4, day: 15 };

const spatial = [spatialPlugin({ mode: "app" })];

let input: InputSystem | null = null;

type OriginPlace = "before-calendar" | "above-grid";

function Capture(): React.ReactNode {
  const system = useInputSystem();
  useEffect(() => {
    input = system;
  }, [system]);
  return null;
}

function Grid(): React.ReactNode {
  const api = useCalendarContext();
  return (
    <>
      <CalendarGrid>
        {api.weeks.map((week, row) => (
          <CalendarWeekRow key={toISO(week[0] as DateValue)} index={row}>
            {week.map((day) => (
              <CalendarCell key={toISO(day)} value={day} style={{ width: 80, height: 32 }} />
            ))}
          </CalendarWeekRow>
        ))}
      </CalendarGrid>
      <output data-testid="value">{api.value === null ? "none" : toISO(api.value)}</output>
    </>
  );
}

function scene(place: OriginPlace, onValueChange: () => void): React.ReactNode {
  const origin = (
    <ButtonRoot data-testid="origin" style={{ display: "block", width: 80 }}>
      Before
    </ButtonRoot>
  );
  return (
    <NavProvider plugins={spatial}>
      <Capture />
      {place === "before-calendar" ? origin : null}
      <CalendarRoot defaultValue={SELECTED} firstDayOfWeek={1} onValueChange={onValueChange}>
        <CalendarHeader>
          <CalendarPrevTrigger aria-label="Previous month" />
          <CalendarViewTrigger>
            <CalendarCaption />
          </CalendarViewTrigger>
          <CalendarNextTrigger aria-label="Next month" />
        </CalendarHeader>
        {place === "above-grid" ? origin : null}
        <Grid />
      </CalendarRoot>
    </NavProvider>
  );
}

async function mountOnOrigin(
  place: OriginPlace,
  onValueChange: () => void = () => {},
): Promise<Mounted> {
  const view = mount(scene(place, onValueChange));
  await settle();
  const origin = view.container.querySelector<HTMLElement>('[data-testid="origin"]');
  if (origin === null) throw new Error("no origin");
  if (!document.hasFocus()) window.focus();
  fire(() => origin.focus());
  await settle();
  expect(document.activeElement).toBe(origin);
  return view;
}

async function pad(intent: "moveDown" | "moveRight"): Promise<void> {
  fire(() => {
    input?.emit({ intent, source: "gamepad" });
  });
  await twoFrames();
  await settle();
}

function focusedDate(): string | null | undefined {
  return document.activeElement?.getAttribute("data-value");
}

async function tabToGrid(): Promise<number> {
  let presses = 0;
  while (focusedDate() == null && presses < 8) {
    await realKey("{Tab}");
    presses += 1;
  }
  return presses;
}

afterEach(() => {
  unmountAll();
});

describe("the d-pad of the gamepad, entering a calendar where Tab enters", () => {
  it("lands on the selected date, not on the nearest day of the previous month", async () => {
    await mountOnOrigin("above-grid");
    await pad("moveDown");
    expect(focusedDate()).toBe("2026-04-15");
  });

  it("keeps the month on screen and the selected value when the d-pad enters", async () => {
    const onValueChange = vi.fn();
    const view = await mountOnOrigin("above-grid", onValueChange);
    await pad("moveDown");
    expect({
      month: view.container.querySelector('[role="grid"]')?.getAttribute("aria-label"),
      value: view.container.querySelector('[data-testid="value"]')?.textContent,
      calls: onValueChange.mock.calls,
    }).toEqual({ month: "April 2026", value: "2026-04-15", calls: [] });
  });

  it("moves right from the same date whether entered with Tab or with the d-pad", async () => {
    await mountOnOrigin("before-calendar");
    await tabToGrid();
    await pad("moveRight");
    const tab = focusedDate();
    unmountAll();

    await mountOnOrigin("above-grid");
    await pad("moveDown");
    await pad("moveRight");
    const dpad = focusedDate();

    expect({ tab, dpad }).toEqual({ tab: "2026-04-16", dpad: "2026-04-16" });
  });

  it("is where Tab enters a calendar, after the three header buttons", async () => {
    await mountOnOrigin("before-calendar");
    const presses = await tabToGrid();
    expect({ presses, focus: focusedDate() }).toEqual({ presses: 4, focus: "2026-04-15" });
  });
});
