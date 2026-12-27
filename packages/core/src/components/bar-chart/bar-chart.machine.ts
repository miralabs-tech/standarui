import { timeout } from "../../dom/raf";
import { getComputedDir, resolveDir } from "../../dom/text-dir";
import { trackDismissableLayer } from "../../interaction/dismissable";
import { createMachine } from "../../machine/create-machine";
import type { Machine } from "../../machine/types";
import {
  focusElement,
  getInputModality,
  type NavigationIntent,
  trackInputModality,
} from "../../nav";
import type { Direction, InputModality } from "../../types";
import { moveBar, readValue } from "./bar-chart.data";
import { getBarEl, getRootEl, getTooltipEl, getTooltipId } from "./bar-chart.dom";
import type { BarChartBarRef, BarChartMove, BarChartSchema } from "./bar-chart.types";

const CLOSE_DELAY = 100;

const INTENT_MOVES: Partial<Record<NavigationIntent, BarChartMove>> = {
  moveUp: "prevSeries",
  moveDown: "nextSeries",
  moveLeft: "prevGroup",
  moveRight: "nextGroup",
};

export function sameBar(a: BarChartBarRef | null, b: BarChartBarRef | null): boolean {
  return a === b || (a !== null && b !== null && a.index === b.index && a.series === b.series);
}

export function mirrorMove(move: BarChartMove, dir: Direction): BarChartMove {
  if (dir !== "rtl") return move;
  if (move === "prevGroup") return "nextGroup";
  return move === "nextGroup" ? "prevGroup" : move;
}

export const machine: Machine<BarChartSchema> = createMachine<BarChartSchema>({
  props({ props }) {
    return {
      tickCount: 3,
      groupGap: 0.3,
      barGap: 0.15,
      locale: "en-US",
      formatOptions: {},
      intents: null,
      ...props,
      label: props.label ?? "",
      data: props.data ?? [],
      category: props.category ?? "",
      series: props.series ?? [],
    };
  },

  context({ bindable, prop }) {
    const bar = () => ({ defaultValue: null, isEqual: sameBar });
    return {
      dir: bindable<Direction>(() => ({ defaultValue: "ltr" })),
      active: bindable<BarChartBarRef | null>(() => ({
        ...bar(),
        onChange(value) {
          const series = value === null ? undefined : prop("series")[value.series];
          prop("onActiveChange")?.(
            value === null || series === undefined
              ? null
              : { index: value.index, seriesKey: series.key },
          );
        },
      })),
      hovered: bindable<BarChartBarRef | null>(bar),
      focused: bindable<BarChartBarRef | null>(bar),
      visited: bindable<BarChartBarRef | null>(bar),
      focusSource: bindable<InputModality | null>(() => ({ defaultValue: null })),
    };
  },

  refs() {
    return { pointed: null, touchStart: null };
  },

  initialState() {
    return "closed";
  },

  effects: ["trackDir", "trackModality", "captureIntents"],

  watch({ context, prop, scope, track, action, send }) {
    track(
      () => [getComputedDir(getRootEl(scope))],
      () => action(["syncDir"]),
    );
    const isLost = (bar: BarChartBarRef | null): boolean =>
      bar !== null && readValue({ data: prop("data"), series: prop("series") }, bar) === null;
    track(
      () => [isLost(context.get("active"))],
      () => {
        if (!isLost(context.get("active"))) return;
        if (isLost(context.get("focused"))) action(["clearFocused"]);
        send({ type: "TOOLTIP.DISMISS" });
      },
    );
  },

  on: {
    "BAR.NAVIGATE": { actions: ["navigate"] },
    "DIR.SYNC": { actions: ["syncDir"] },
  },

  states: {
    closed: {
      on: {
        "BAR.ENTER": { target: "open", actions: ["setHovered"] },
        "BAR.FOCUS": { target: "open", actions: ["setFocused"] },
        "BAR.BLUR": { actions: ["clearFocused"] },
      },
    },

    open: {
      effects: ["trackDismissable"],
      on: {
        "BAR.ENTER": { actions: ["setHovered"] },
        "BAR.FOCUS": { actions: ["setFocused"] },
        "BAR.BLUR": [
          { guard: "isHovering", actions: ["clearFocused"] },
          { target: "closed", actions: ["clearFocused", "close"] },
        ],
        "BAR.LEAVE": { guard: "isHovering", target: "leaving" },
        "TOOLTIP.LEAVE": { target: "leaving" },
        "TOOLTIP.DISMISS": { target: "closed", actions: ["close"] },
      },
    },

    // The grace that lets the pointer cross from a bar to its tooltip.
    leaving: {
      effects: ["trackDismissable", "waitCloseDelay"],
      on: {
        "BAR.ENTER": { target: "open", actions: ["setHovered"] },
        "TOOLTIP.ENTER": { target: "open" },
        "BAR.FOCUS": { target: "open", actions: ["setFocused"] },
        "BAR.BLUR": { actions: ["clearFocused"] },
        "TOOLTIP.DISMISS": { target: "closed", actions: ["close"] },
        "CLOSE.ELAPSED": [
          { guard: "isFocused", target: "open", actions: ["leaveHover"] },
          { target: "closed", actions: ["close"] },
        ],
      },
    },
  },

  implementations: {
    guards: {
      isHovering: ({ context }) => context.get("hovered") !== null,
      isFocused: ({ context }) => context.get("focused") !== null,
    },

    actions: {
      setHovered({ context, event }) {
        if (event.type !== "BAR.ENTER") return;
        context.set("hovered", event.bar);
        context.set("active", event.bar);
      },

      setFocused({ context, event, scope }) {
        if (event.type !== "BAR.FOCUS") return;
        if (!sameBar(context.get("hovered"), event.bar)) context.set("hovered", null);
        context.set("focused", event.bar);
        context.set("visited", event.bar);
        context.set("focusSource", getInputModality(scope.getDoc()));
        context.set("active", event.bar);
      },

      clearFocused({ context }) {
        context.set("focused", null);
        context.set("focusSource", null);
      },

      leaveHover({ context }) {
        context.set("hovered", null);
        context.set("active", context.get("focused"));
      },

      close({ context }) {
        context.set("hovered", null);
        context.set("active", null);
      },

      navigate({ context, event, prop, scope }) {
        if (event.type !== "BAR.NAVIGATE") return;
        const next = moveBar({ data: prop("data"), series: prop("series") }, event.bar, event.move);
        if (next === null) return;
        context.set("visited", next);
        focusElement(getBarEl(scope, next));
      },

      syncDir({ context, scope }) {
        context.set("dir", getComputedDir(getRootEl(scope)));
      },
    },

    effects: {
      trackDir({ send }) {
        send({ type: "DIR.SYNC" });
      },

      trackModality({ scope }) {
        if (scope.getRootNode() === null) return;
        return trackInputModality(scope.getDoc());
      },

      captureIntents({ context, prop, scope, send }) {
        const host = prop("intents");
        if (host === null || host === undefined) return;
        return host.pushScope(
          (event) => {
            const bar = context.get("focused");
            const move = INTENT_MOVES[event.intent];
            if (bar === null || move === undefined) return false;
            const resolved = mirrorMove(move, resolveDir(prop("dir"), getRootEl(scope)));
            const data = { data: prop("data"), series: prop("series") };
            if (moveBar(data, bar, resolved) === null) return false;
            send({ type: "BAR.NAVIGATE", bar, move: resolved });
            return true;
          },
          { within: () => getRootEl(scope) },
        );
      },

      trackDismissable({ scope, send }) {
        return trackDismissableLayer(getTooltipEl(scope), {
          id: getTooltipId(scope),
          type: "tooltip",
          modal: false,
          exclude: () => [getRootEl(scope)],
          dismissOnFocusOutside: false,
          onDismiss: () => send({ type: "TOOLTIP.DISMISS" }),
        });
      },

      waitCloseDelay({ scope, send }) {
        const win = getRootEl(scope)?.ownerDocument.defaultView;
        if (win === null || win === undefined) return;
        return timeout(win, () => send({ type: "CLOSE.ELAPSED" }), CLOSE_DELAY);
      },
    },
  },
});
