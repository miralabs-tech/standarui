import { timeout } from "../../dom/raf";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { getRootEl } from "./skeleton.dom";
import type { SkeletonSchema } from "./skeleton.types";

function windowOf({ scope }: MachineParams<SkeletonSchema>): Window | null {
  return getRootEl(scope)?.ownerDocument?.defaultView ?? null;
}

// The minimum spans `visible` and `settling`, so no single state effect can own it.
function armMinimum(params: MachineParams<SkeletonSchema>): void {
  const { context, prop, refs, send } = params;
  refs.get("cancelMinimum")?.();
  const win = windowOf(params);
  const held = win !== null && prop("minDuration") > 0;
  context.set("minElapsed", !held);
  refs.set(
    "cancelMinimum",
    held ? timeout(win, () => send({ type: "MINIMUM.ELAPSED" }), prop("minDuration")) : undefined,
  );
}

export const machine: Machine<SkeletonSchema> = createMachine<SkeletonSchema>({
  props({ props }) {
    return {
      loading: false,
      delay: 200,
      minDuration: 400,
      ...props,
    };
  },

  context({ bindable }) {
    return {
      minElapsed: bindable<boolean>(() => ({
        defaultValue: false,
        debugLabel: "skeleton minElapsed",
      })),
    };
  },

  refs() {
    return { cancelMinimum: undefined };
  },

  initialState({ prop }) {
    if (!prop("loading")) return "ready";
    return prop("delay") > 0 ? "pending" : "visible";
  },

  effects: ["trackMinimum"],

  watch({ prop, send, track }) {
    track(
      () => [prop("loading")],
      () => send({ type: prop("loading") ? "LOADING.START" : "LOADING.END" }),
    );
  },

  states: {
    ready: {
      on: {
        "LOADING.START": [
          { guard: "isImmediate", target: "visible", actions: ["armMinimum", "notifyShown"] },
          { target: "pending" },
        ],
      },
    },

    pending: {
      effects: ["waitDelay"],
      on: {
        "DELAY.ELAPSED": { target: "visible", actions: ["armMinimum", "notifyShown"] },
        "LOADING.END": { target: "ready" },
      },
    },

    visible: {
      on: {
        "LOADING.END": [
          { guard: "isMinimumElapsed", target: "ready", actions: ["notifyHidden"] },
          { target: "settling" },
        ],
        "MINIMUM.ELAPSED": { actions: ["markElapsed"] },
      },
    },

    settling: {
      on: {
        "LOADING.START": { target: "visible" },
        "MINIMUM.ELAPSED": { target: "ready", actions: ["markElapsed", "notifyHidden"] },
      },
    },
  },

  implementations: {
    guards: {
      isImmediate: ({ prop }) => prop("delay") <= 0,
      isMinimumElapsed: ({ context }) => context.get("minElapsed"),
    },

    actions: {
      armMinimum,
      markElapsed({ context }) {
        context.set("minElapsed", true);
      },
      notifyShown({ prop }) {
        prop("onVisibleChange")?.({ visible: true });
      },
      notifyHidden({ prop }) {
        prop("onVisibleChange")?.({ visible: false });
      },
    },

    effects: {
      trackMinimum(params) {
        const { context, refs, state } = params;
        if (state.matches("visible", "settling") && !context.get("minElapsed")) armMinimum(params);
        return () => refs.get("cancelMinimum")?.();
      },

      waitDelay(params) {
        const win = windowOf(params);
        if (win === null) return;
        return timeout(win, () => params.send({ type: "DELAY.ELAPSED" }), params.prop("delay"));
      },
    },
  },
});
