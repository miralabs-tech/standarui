/**
 * A button looks like it needs no machine, and then you write down what it owes:
 * a press state that survives the finger sliding off and back, a loading state
 * that refuses activation without lying to the accessibility tree, a disabled
 * state with two different spellings, and the same behaviour when the root is not
 * a `<button>` at all.
 *
 * Who activates the control depends on that last point, and the split is the one
 * design decision here. On a real `<button>` the browser is already correct:
 * Enter and Space produce a click, forms submit, and the press primitive is used
 * for the pointer *visual* only, with its keyboard handling off — turning it on
 * would `preventDefault` Space and quietly stop `type="submit"` from submitting.
 * On a substituted element there is no native click to wait for, so the press
 * primitive synthesises the APG keyboard behaviour and activation comes from it.
 * Exactly one of the two paths is live at a time, which is what keeps a touch
 * from firing the machine twice through the compatibility click.
 */

import { getLiveAnnouncer } from "../../a11y/live-announcer";
import { timeout } from "../../dom/raf";
import { trackPress } from "../../interaction/press";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { getInputModality, trackInputModality } from "../../nav";
import type { InputModality } from "../../types";
import { createDeferral } from "../../utils/deferral";
import { getRootEl } from "./button.dom";
import type { ButtonSchema, ButtonStatus } from "./button.types";

type Params = MachineParams<ButtonSchema>;

function windowOf({ scope }: Params): Window | null {
  return getRootEl(scope)?.ownerDocument?.defaultView ?? null;
}

function isWorking({ prop, context }: Params): boolean {
  return prop("loading") || context.get("working");
}

function isBusy(params: Params): boolean {
  return isWorking(params) || params.context.get("indicator");
}

function announce({ scope }: Params, text: string | undefined): void {
  if (text === undefined) return;
  getLiveAnnouncer(scope.getDoc()).announce(text, "polite");
}

function cancelDone({ refs }: Params): void {
  refs.get("cancelDone")?.();
  refs.set("cancelDone", undefined);
}

function syncIndicator(params: Params): void {
  const { context, prop, refs, send } = params;
  const deferral = refs.get("deferral");
  if (deferral === undefined) return;
  const busy = isWorking(params);
  if (busy) {
    deferral.start(windowOf(params), {
      delay: prop("loadingDelay"),
      minDuration: prop("loadingMinDuration"),
    });
  } else {
    deferral.end();
  }
  context.set("indicator", deferral.shown());
  if (busy || deferral.shown() || context.get("status") !== "pending") return;

  context.set("status", "done");
  announce(params, prop("doneText"));
  const win = windowOf(params);
  cancelDone(params);
  if (win !== null) {
    refs.set(
      "cancelDone",
      timeout(win, () => send({ type: "DONE.ELAPSED" }), prop("doneDuration")),
    );
  }
}

function runAction(params: Params, originalEvent: Event): void {
  const { context, prop, refs, send } = params;
  const action = prop("action");
  if (action === undefined) return;

  cancelDone(params);
  context.set("status", "idle");
  const result = action({ originalEvent }) as PromiseLike<unknown> | undefined;
  const run = refs.get("run") + 1;
  refs.set("run", run);
  context.set("status", "pending");

  if (typeof result?.then !== "function") {
    syncIndicator(params);
    return;
  }

  context.set("working", true);
  context.set("pressed", false);
  if (!prop("loading")) announce(params, prop("loadingText"));
  syncIndicator(params);

  const settle = (ok: boolean): void => {
    if (refs.get("run") === run) send({ type: "ACTION.SETTLE", ok });
  };
  Promise.resolve(result).then(
    () => settle(true),
    (error: unknown) => {
      settle(false);
      throw error;
    },
  );
}

export const machine: Machine<ButtonSchema> = createMachine<ButtonSchema>({
  props({ props }) {
    return {
      type: "button",
      variant: "filled",
      size: "md",
      disabled: false,
      loading: false,
      focusableWhenDisabled: false,
      nativeButton: true,
      doneDuration: 1500,
      loadingDelay: 200,
      ...props,
      loadingMinDuration: props.loadingMinDuration ?? (props.loadingDelay === 0 ? 0 : 400),
    };
  },

  context({ bindable, prop }) {
    return {
      status: bindable<ButtonStatus>(() => ({ defaultValue: "idle" })),
      working: bindable<boolean>(() => ({ defaultValue: false })),
      indicator: bindable<boolean>(() => ({
        defaultValue: prop("loading") && prop("loadingDelay") <= 0,
      })),
      pressed: bindable<boolean>(() => ({ defaultValue: false })),
      focusSource: bindable<InputModality | null>(() => ({ defaultValue: null })),
    };
  },

  refs() {
    return { run: 0, deferral: undefined, cancelDone: undefined };
  },

  initialState() {
    return "idle";
  },

  effects: ["trackModality", "trackPointerPress", "trackWork"],

  watch({ prop, track, send }) {
    track(
      () => [prop("loading")],
      () => send({ type: "LOADING.CHANGE" }),
    );
  },

  on: {
    "LOADING.CHANGE": { actions: ["announceLoading", "clearPressed", "syncIndicator"] },
    "INDICATOR.CHANGE": { actions: ["syncIndicator"] },
    "ACTION.SETTLE": { actions: ["settleAction"] },
    "DONE.ELAPSED": { actions: ["finishDone"] },
    "ROOT.CLICK": { guard: "isInteractive", actions: ["invokeOnPress"] },
    "ROOT.PRESS": { guard: "isInteractive", actions: ["invokeOnPress"] },
    "ROOT.PRESS_START": { guard: "isInteractive", actions: ["setPressed"] },
    "ROOT.PRESS_END": { actions: ["clearPressed"] },
    "ROOT.FOCUS": { target: "focused", actions: ["captureFocusSource"] },
  },

  states: {
    idle: {},
    focused: {
      exit: ["clearFocusSource", "clearPressed"],
      on: { "ROOT.BLUR": { target: "idle" } },
    },
  },

  implementations: {
    guards: {
      isInteractive: (params) => !params.prop("disabled") && !isBusy(params),
    },

    actions: {
      invokeOnPress(params) {
        const { prop, event } = params;
        // A real button is activated by its own click, a substituted element by the
        // press primitive. Accepting both would double-fire on touch, where the
        // compatibility click follows the pointer sequence.
        const expected = prop("nativeButton") ? "ROOT.CLICK" : "ROOT.PRESS";
        if (event.type !== expected) return;
        const { originalEvent } = event as { originalEvent: Event };
        prop("onPress")?.({ originalEvent });
        runAction(params, originalEvent);
      },
      setPressed({ context }) {
        context.set("pressed", true);
      },
      clearPressed({ context }) {
        context.set("pressed", false);
      },
      captureFocusSource({ context, scope }) {
        context.set("focusSource", getInputModality(scope.getDoc()));
      },
      clearFocusSource({ context }) {
        context.set("focusSource", null);
      },
      announceLoading(params) {
        if (params.prop("loading")) announce(params, params.prop("loadingText"));
      },
      syncIndicator,
      settleAction(params) {
        const { context, event } = params;
        if (event.type !== "ACTION.SETTLE") return;
        context.set("working", false);
        if (!event.ok) context.set("status", "idle");
        syncIndicator(params);
      },
      finishDone({ context }) {
        context.set("status", "idle");
      },
    },

    effects: {
      // No listener: the source is read once, when focus lands, so a modality
      // change no longer has to reach every mounted control. Holding the handle
      // is the whole job — the tracker has to be running before the first Tab.
      trackModality({ scope }) {
        return trackInputModality(scope.getDoc());
      },

      trackWork(params) {
        const { context, refs, send } = params;
        refs.set(
          "deferral",
          createDeferral(() => send({ type: "INDICATOR.CHANGE" })),
        );
        syncIndicator(params);
        return () => {
          refs.set("run", refs.get("run") + 1);
          refs.get("deferral")?.dispose();
          refs.set("deferral", undefined);
          cancelDone(params);
          context.set("working", false);
          context.set("status", "idle");
          context.set("indicator", false);
        };
      },

      trackPointerPress(params) {
        const { scope, prop, send } = params;
        return trackPress(getRootEl(scope), {
          isDisabled: () => prop("disabled") || isBusy(params),
          // Off for a real button: see the note at the top of the file.
          keyboard: !prop("nativeButton"),
          onPressStart: () => send({ type: "ROOT.PRESS_START" }),
          onPressEnd: () => send({ type: "ROOT.PRESS_END" }),
          onPressCancel: () => send({ type: "ROOT.PRESS_END" }),
          onPress: (event) => send({ type: "ROOT.PRESS", originalEvent: event.originalEvent }),
        });
      },
    },
  },
});
