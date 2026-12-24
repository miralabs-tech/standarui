import { getLiveAnnouncer } from "../../a11y/live-announcer";
import { setStyle } from "../../dom/attrs";
import { timeout } from "../../dom/raf";
import { trackPress } from "../../interaction/press";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { getInputModality, trackInputModality } from "../../nav";
import type { InputModality } from "../../types";
import { getRootEl } from "./hold-button.dom";
import type { HoldButtonSchema } from "./hold-button.types";

type Params = MachineParams<HoldButtonSchema>;

function wait(
  params: Params,
  type: "HOLD.ELAPSED" | "ARMED.ELAPSED" | "CONFIRMED.ELAPSED",
  ms: number,
): VoidFunction | undefined {
  const win = getRootEl(params.scope)?.ownerDocument?.defaultView;
  if (win === null || win === undefined) return undefined;
  return timeout(win, () => params.send({ type }), ms);
}

// Through the CSSOM: a `style` attribute in server HTML is refused under a strict CSP.
function writeDurations({ scope, prop, refs }: Params): void {
  const root = getRootEl(scope);
  if (root === null) return;
  refs.get("clearDurations")?.();
  refs.set(
    "clearDurations",
    setStyle(root, {
      "--sui-hold-button-duration": `${prop("duration")}ms`,
      "--sui-hold-button-release": `${prop("releaseDuration")}ms`,
    }),
  );
}

export const machine: Machine<HoldButtonSchema> = createMachine<HoldButtonSchema>({
  props({ props }) {
    return {
      disabled: false,
      focusableWhenDisabled: false,
      nativeButton: true,
      duration: 2000,
      releaseDuration: 200,
      confirmedDuration: 600,
      armedDuration: 5000,
      ...props,
    };
  },

  context({ bindable }) {
    return {
      focusSource: bindable<InputModality | null>(() => ({ defaultValue: null })),
    };
  },

  refs() {
    return { source: undefined, pointerDown: false, touch: false, clearDurations: undefined };
  },

  initialState() {
    return "idle";
  },

  effects: ["trackModality", "trackPointerPress", "trackDurations"],

  watch({ prop, track, send }) {
    track(
      () => [prop("disabled")],
      () => send({ type: "DISABLED.CHANGE" }),
    );
    track(
      () => [prop("duration"), prop("releaseDuration")],
      () => send({ type: "DURATIONS.CHANGE" }),
    );
  },

  on: {
    "ROOT.FOCUS": { actions: ["captureFocusSource"] },
    "ROOT.BLUR": { actions: ["clearFocusSource"] },
    "DISABLED.CHANGE": { guard: "isDisabled", target: "idle" },
    "DURATIONS.CHANGE": { actions: ["writeDurations"] },
  },

  states: {
    idle: {
      on: {
        "HOLD.START": { guard: "isInteractive", target: "holding", actions: ["setSource"] },
        "ROOT.CLICK": {
          guard: "isUnheldClick",
          target: "armed",
          actions: ["announceConfirmAgain"],
        },
      },
    },

    holding: {
      effects: ["waitHold"],
      on: {
        "HOLD.ELAPSED": { target: "confirmed", actions: ["invokeOnConfirm"] },
        "HOLD.CANCEL": { guard: "isHoldSource", target: "idle" },
        "ROOT.ESCAPE": { target: "idle" },
        "ROOT.BLUR": { target: "idle", actions: ["clearFocusSource"] },
      },
    },

    armed: {
      effects: ["waitArmed"],
      on: {
        "HOLD.START": { guard: "isInteractive", target: "holding", actions: ["setSource"] },
        "ROOT.CLICK": {
          guard: "isUnheldClick",
          target: "confirmed",
          actions: ["invokeOnConfirm"],
        },
        "ARMED.ELAPSED": { target: "idle" },
        "ROOT.ESCAPE": { target: "idle" },
        "ROOT.BLUR": { target: "idle", actions: ["clearFocusSource"] },
      },
    },

    confirmed: {
      effects: ["waitConfirmed"],
      on: { "CONFIRMED.ELAPSED": { target: "idle" } },
    },
  },

  implementations: {
    guards: {
      isInteractive: ({ prop }) => !prop("disabled"),
      isDisabled: ({ prop }) => prop("disabled"),
      isHoldSource: ({ refs, event }) =>
        event.type === "HOLD.CANCEL" && event.source === refs.get("source"),
      // `detail` 0 is a click no pointer made: a screen reader, voice control, a gamepad.
      isUnheldClick: ({ prop, refs, event }) => {
        if (event.type !== "ROOT.CLICK" || prop("disabled")) return false;
        return event.detail === 0 || !refs.get("pointerDown");
      },
    },

    actions: {
      writeDurations,
      setSource({ refs, event }) {
        if (event.type === "HOLD.START") refs.set("source", event.source);
      },
      invokeOnConfirm({ prop }) {
        prop("onConfirm")?.();
      },
      announceConfirmAgain({ prop, scope }) {
        const text = prop("confirmAgainText");
        if (text !== undefined) getLiveAnnouncer(scope.getDoc()).announce(text, "polite");
      },
      captureFocusSource({ context, scope }) {
        context.set("focusSource", getInputModality(scope.getDoc()));
      },
      clearFocusSource({ context }) {
        context.set("focusSource", null);
      },
    },

    effects: {
      trackModality({ scope }) {
        return trackInputModality(scope.getDoc());
      },

      trackPointerPress({ scope, prop, refs, send }) {
        return trackPress(getRootEl(scope), {
          isDisabled: () => prop("disabled"),
          onPressStart: (event) => {
            if (event.originalEvent.type !== "pointerdown") return;
            refs.set("touch", event.pointerType === "touch");
            // A "virtual" pointer is assistive technology: its click takes the armed path.
            if (event.pointerType === "virtual") return;
            refs.set("pointerDown", true);
            send({ type: "HOLD.START", source: "pointer" });
          },
          onPressEnd: () => send({ type: "HOLD.CANCEL", source: "pointer" }),
        });
      },

      trackDurations(params) {
        const { refs } = params;
        writeDurations(params);
        return () => {
          refs.get("clearDurations")?.();
          refs.set("clearDurations", undefined);
        };
      },

      waitHold: (params) => wait(params, "HOLD.ELAPSED", params.prop("duration")),
      waitArmed: (params) => wait(params, "ARMED.ELAPSED", params.prop("armedDuration")),
      waitConfirmed: (params) =>
        wait(params, "CONFIRMED.ELAPSED", params.prop("confirmedDuration")),
    },
  },
});
