import { timeout } from "../../dom/raf";
import { resolveEnvironment } from "../../environment/environment";
import { createMachine } from "../../machine/create-machine";
import type { Machine } from "../../machine/types";
import { getRootEl } from "./number-ticker.dom";
import type {
  NumberTickerDirection,
  NumberTickerSchema,
  ResolvedNumberTickerMachineProps,
} from "./number-ticker.types";

const REST_MS = 500;

function formatKey(props: Pick<ResolvedNumberTickerMachineProps, "locale" | "formatOptions">) {
  return `${props.locale} ${JSON.stringify(props.formatOptions)}`;
}

export const machine: Machine<NumberTickerSchema> = createMachine<NumberTickerSchema>({
  props({ props }) {
    return {
      locale: "en-US",
      formatOptions: {},
      announce: false,
      ...props,
      value: props.value ?? 0,
    };
  },

  context({ bindable, prop }) {
    return {
      rested: bindable<number>(() => ({ defaultValue: prop("value") })),
      immediate: bindable<boolean>(() => ({ defaultValue: true })),
      direction: bindable<NumberTickerDirection | null>(() => ({ defaultValue: null })),
    };
  },

  refs({ prop }) {
    return {
      value: prop("value"),
      format: formatKey({ locale: prop("locale"), formatOptions: prop("formatOptions") }),
    };
  },

  initialState() {
    return "resting";
  },

  watch({ prop, track, send }) {
    track(
      () => [
        prop("value"),
        formatKey({ locale: prop("locale"), formatOptions: prop("formatOptions") }),
      ],
      () => send({ type: "PROPS.CHANGE" }),
    );
  },

  states: {
    resting: {
      on: {
        "PROPS.CHANGE": [
          { guard: "isAnnounced", target: "changing", actions: ["sync"] },
          { actions: ["sync"] },
        ],
      },
    },
    changing: {
      effects: ["waitRest"],
      on: {
        "PROPS.CHANGE": { target: "changing", reenter: true, actions: ["sync"] },
        "REST.ELAPSED": { target: "resting", actions: ["rest"] },
      },
    },
  },

  implementations: {
    guards: {
      isAnnounced: ({ prop }) => prop("announce"),
    },

    actions: {
      sync({ context, prop, refs, scope }) {
        const value = prop("value");
        const format = formatKey({
          locale: prop("locale"),
          formatOptions: prop("formatOptions"),
        });
        const previous = refs.get("value");
        const reformatted = format !== refs.get("format");
        if (!reformatted && Object.is(value, previous)) return;
        refs.set("value", value);
        refs.set("format", format);
        if (!prop("announce")) context.set("rested", value);
        context.set("immediate", reformatted || resolveEnvironment(getRootEl(scope)).reducedMotion);
        context.set("direction", reformatted ? null : value > previous ? "up" : "down");
      },
      rest({ context, prop }) {
        context.set("rested", prop("value"));
      },
    },

    effects: {
      waitRest({ scope, send }) {
        const win = getRootEl(scope)?.ownerDocument.defaultView;
        if (win === null || win === undefined) return;
        return timeout(win, () => send({ type: "REST.ELAPSED" }), REST_MS);
      },
    },
  },
});
