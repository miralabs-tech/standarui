import { getComputedDir } from "../../dom/text-dir";
import { createMachine } from "../../machine/create-machine";
import type { Machine } from "../../machine/types";
import type { Direction } from "../../types";
import { getRootEl } from "./distribution-bar.dom";
import type { DistributionBarSchema } from "./distribution-bar.types";

export const machine: Machine<DistributionBarSchema> = createMachine<DistributionBarSchema>({
  props({ props }) {
    return {
      locale: "en-US",
      formatOptions: {},
      ...props,
      label: props.label ?? "",
      segments: props.segments ?? [],
    };
  },

  context({ bindable }) {
    return { dir: bindable<Direction>(() => ({ defaultValue: "ltr" })) };
  },

  initialState() {
    return "idle";
  },

  effects: ["trackDir"],

  watch({ scope, track, action }) {
    track(
      () => [getComputedDir(getRootEl(scope))],
      () => action(["syncDir"]),
    );
  },

  on: {
    "DIR.SYNC": { actions: ["syncDir"] },
  },

  states: {
    idle: {},
  },

  implementations: {
    actions: {
      syncDir({ context, scope }) {
        context.set("dir", getComputedDir(getRootEl(scope)));
      },
    },

    effects: {
      trackDir({ send }) {
        send({ type: "DIR.SYNC" });
      },
    },
  },
});
