/**
 * A field and the commands it filters. The machine has no open state: the surface
 * around it is mounted and unmounted, and each mount starts from `defaultQuery`. The
 * focus stays in the field, for the reason written in `combobox.machine.ts`.
 */

import { getLiveAnnouncer } from "../../a11y/live-announcer";
import { getDefaultResultsText, getOptionMove, moveOption } from "../../collection/options";
import { trackScrollEdges as trackEdges } from "../../interaction/scroll-edges";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { getControlEl, getItemEl, getListEl } from "./command-palette.dom";
import { getActiveOption, getCount, getOptions } from "./command-palette.list";
import type { CommandPaletteOption, CommandPaletteSchema } from "./command-palette.types";

type Params = MachineParams<CommandPaletteSchema>;

function run({ prop }: Params, option: CommandPaletteOption, secondary: boolean): void {
  if (!secondary) prop("onSelect")?.({ value: option.value });
  else if (option.secondaryLabel !== undefined) {
    prop("onSecondarySelect")?.({ value: option.value });
  }
}

export const machine: Machine<CommandPaletteSchema> = createMachine<CommandPaletteSchema>({
  props({ props }) {
    return {
      options: [],
      busy: false,
      loopFocus: true,
      getResultsText: getDefaultResultsText,
      intents: null,
      ...props,
    };
  },

  context({ prop, bindable }) {
    return {
      query: bindable<string>(() => ({
        defaultValue: prop("defaultQuery") ?? "",
        onChange: (query) => prop("onQueryChange")?.({ query }),
        debugLabel: "command-palette query",
      })),
      highlightedValue: bindable<string | null>(() => ({ defaultValue: null })),
    };
  },

  initialState() {
    return "idle";
  },

  effects: ["prepareAnnouncer", "captureIntents", "trackScrollEdges"],

  watch(params) {
    const { context, prop, track, action } = params;
    track(
      () => [context.get("query"), getActiveOption(params)?.value],
      () => action(["revealHighlighted"]),
    );
    track(
      () => [context.get("query"), getCount(params), prop("busy")],
      () => action(["announceResults"]),
    );
  },

  on: {
    "CONTROL.INPUT": { actions: ["setQuery"] },
    "HIGHLIGHT.MOVE": { actions: ["moveHighlight"] },
    "HIGHLIGHT.COMMIT": { actions: ["commitHighlighted"] },
    "ITEM.POINTERMOVE": { actions: ["pointHighlight"] },
    "ITEM.CLICK": { actions: ["commitItem"] },
  },

  states: { idle: {} },

  implementations: {
    actions: {
      setQuery({ context, event }) {
        if (event.type !== "CONTROL.INPUT") return;
        context.set("query", event.text);
        context.set("highlightedValue", null);
      },

      moveHighlight(params) {
        const { context, event, prop } = params;
        if (event.type !== "HIGHLIGHT.MOVE") return;
        const next = moveOption(
          getOptions(params),
          getActiveOption(params),
          event.move,
          prop("loopFocus"),
        );
        if (next !== null) context.set("highlightedValue", next.value);
      },

      pointHighlight({ context, event }) {
        if (event.type === "ITEM.POINTERMOVE") context.set("highlightedValue", event.value);
      },

      commitHighlighted(params) {
        const { event } = params;
        const active = getActiveOption(params);
        if (event.type === "HIGHLIGHT.COMMIT" && active !== null) {
          run(params, active, event.secondary);
        }
      },

      commitItem(params) {
        const { event } = params;
        if (event.type !== "ITEM.CLICK") return;
        const option = getOptions(params).find((entry) => entry.value === event.value);
        if (option !== undefined) run(params, option, event.secondary);
      },

      revealHighlighted(params) {
        const { scope } = params;
        const active = getActiveOption(params);
        const list = getListEl(scope);
        if (active === null || list === null || list.scrollHeight <= list.clientHeight) return;
        // The top rather than the option: its group's label stands above it.
        if (active === getOptions(params)[0]) list.scrollTop = 0;
        else
          getItemEl(scope, active.value)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      },

      announceResults(params) {
        const { context, prop, scope } = params;
        if (prop("busy") || context.get("query").trim() === "") return;
        if (scope.getRootNode() === null) return;
        getLiveAnnouncer(scope.getDoc()).announce(prop("getResultsText")(getCount(params)));
      },
    },

    effects: {
      // Ahead of the first message: a region filled as it appears is silent.
      prepareAnnouncer({ scope }) {
        if (scope.getRootNode() !== null) getLiveAnnouncer(scope.getDoc());
      },

      /**
       * From a keyboard the same intents are answered `"native"`, so the field's own
       * keydown gets the key. `back` is left to the surface, which closes on it.
       */
      captureIntents({ prop, scope, send }) {
        const host = prop("intents");
        if (host === null) return;

        return host.pushScope(
          (event) => {
            const { intent } = event;
            if (!scope.isActiveElement(getControlEl(scope))) return false;
            const move = getOptionMove(intent);
            if (move === null && intent !== "select" && intent !== "secondary") return false;
            if (event.source === "keyboard") return "native";
            if (move !== null) send({ type: "HIGHLIGHT.MOVE", move });
            else if (!event.repeat) {
              send({ type: "HIGHLIGHT.COMMIT", secondary: intent === "secondary" });
            }
            return true;
          },
          { within: () => getControlEl(scope) },
        );
      },

      trackScrollEdges({ scope }) {
        return trackEdges(getListEl(scope));
      },
    },
  },
});
