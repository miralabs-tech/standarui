/**
 * A text field and the list it filters. The focus never leaves the field: the option
 * under the arrows is named by `aria-activedescendant`, the one exception, with the
 * command palette, to the library's rule of a real focus. Moving it into the list
 * would close a phone's keyboard at every step down.
 */

import { getLiveAnnouncer } from "../../a11y/live-announcer";
import { flattenEntries, foldText, type OptionItem } from "../../collection/options";
import { addDomEvent } from "../../dom/event";
import { resolveDir } from "../../dom/text-dir";
import { getNextIndex } from "../../focus/roving-focus";
import { trackDismissableLayer } from "../../interaction/dismissable";
import { getLayerStack } from "../../interaction/layer-stack";
import { trackScrollEdges as trackEdges } from "../../interaction/scroll-edges";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { focusElement } from "../../nav";
import type { Placement } from "../../positioner/compute-position";
import { trackPosition } from "../../positioner/track-position";
import type { Direction } from "../../types";
import {
  getContentEl,
  getContentId,
  getControlEl,
  getHiddenInputEl,
  getItemEl,
  getListEl,
  getPositionerEl,
  getRootEl,
} from "./combobox.dom";
import {
  getActiveOption,
  getEnabledOptions,
  getValueText,
  getVisibleEntries,
} from "./combobox.list";
import type { ComboboxSchema } from "./combobox.types";

type Params = MachineParams<ComboboxSchema>;

const PAGE_SIZE = 10;

function getDefaultResultsText(count: number): string {
  if (count === 0) return "No results";
  return count === 1 ? "1 result" : `${count} results`;
}

function getOptions(params: Params): readonly OptionItem[] {
  return getEnabledOptions(getVisibleEntries(params));
}

function getCount(params: Params): number {
  return flattenEntries(getVisibleEntries(params)).length;
}

function applyValue(params: Params, next: OptionItem | string | null): void {
  const { context, scope } = params;
  const chosen = typeof next === "string" ? { value: next, label: next } : next;
  context.set("draft", null);
  context.set("chosen", chosen);
  context.set("value", chosen?.value ?? null);
  // Written now because Enter's implicit submission can read the form before a repaint.
  if (scope.getRootNode() === null) return;
  const hidden = getHiddenInputEl(scope);
  if (hidden !== null) hidden.value = chosen?.value ?? "";
}

/** Turns what was typed into a value, or puts the last value's text back. */
function settleDraft(params: Params): void {
  const { context, prop, computed } = params;
  const draft = context.get("draft");
  if (draft === null) return;
  const text = draft.trim();
  // Before any search: two options can share a label, and the current one wins.
  if (!computed("isEditable") || text === getValueText(params)) {
    context.set("draft", null);
    return;
  }
  if (text === "") {
    applyValue(params, null);
    return;
  }

  const custom = prop("allowCustomValue");
  const folded = foldText(text);
  const match = flattenEntries(prop("options")).find(
    (option) =>
      option.disabled !== true &&
      (custom ? option.label === text : foldText(option.label) === folded),
  );
  if (match !== undefined) applyValue(params, match);
  else if (custom) applyValue(params, text);
  else context.set("draft", null);
}

function openWith(params: Params, highlighted: string | null): void {
  const { context } = params;
  context.set("query", context.get("draft") ?? "");
  context.set("highlightedValue", highlighted);
  context.set("open", true);
}

function moveTo(params: Params, options: readonly OptionItem[], index: number): void {
  const option = options[index];
  if (option !== undefined) params.context.set("highlightedValue", option.value);
}

function getActiveIndex(params: Params, options: readonly OptionItem[]): number {
  const active = getActiveOption(params, options);
  return active === null ? -1 : options.indexOf(active);
}

export const machine: Machine<ComboboxSchema> = createMachine<ComboboxSchema>({
  props({ props }) {
    return {
      options: [],
      busy: false,
      allowCustomValue: false,
      placement: "bottom-start",
      gap: 4,
      offset: 0,
      flip: true,
      shift: true,
      padding: 8,
      matchWidth: true,
      strategy: "fixed",
      loopFocus: true,
      getResultsText: getDefaultResultsText,
      required: false,
      invalid: false,
      disabled: false,
      readOnly: false,
      intents: null,
      ...props,
    };
  },

  context({ prop, bindable }) {
    return {
      open: bindable<boolean>(() => ({
        defaultValue: prop("defaultOpen") ?? false,
        value: prop("open"),
        onChange: (open) => prop("onOpenChange")?.({ open }),
        debugLabel: "combobox open",
      })),
      value: bindable<string | null>(() => ({
        defaultValue: prop("defaultValue") ?? null,
        value: prop("value"),
        onChange: (value) => prop("onValueChange")?.({ value }),
        debugLabel: "combobox value",
      })),
      query: bindable<string>(() => ({
        defaultValue: "",
        onChange: (query) => prop("onQueryChange")?.({ query }),
        debugLabel: "combobox query",
      })),
      draft: bindable<string | null>(() => ({ defaultValue: null })),
      highlightedValue: bindable<string | null>(() => ({ defaultValue: null })),
      chosen: bindable<{ readonly value: string; readonly label: string } | null>(() => ({
        defaultValue: null,
      })),
      surfaceDir: bindable<Direction | null>(() => ({ defaultValue: null })),
      currentPlacement: bindable<Placement>(() => ({ defaultValue: prop("placement") })),
    };
  },

  computed: {
    isEditable: ({ prop }) => !prop("disabled") && !prop("readOnly"),
  },

  initialState({ prop }) {
    return (prop("open") ?? prop("defaultOpen")) ? "open" : "closed";
  },

  effects: ["prepareAnnouncer", "trackFormReset", "captureIntents"],

  watch(params) {
    const { context, prop, track, send, action } = params;
    track(
      () => [context.get("open")],
      () => send({ type: "OPEN.SYNC" }),
    );
    track(
      () => [getActiveOption(params, getOptions(params))?.value],
      () => action(["revealHighlighted"]),
    );
    track(
      () => [context.get("query"), getCount(params), prop("busy")],
      () => action(["announceResults"]),
    );
  },

  on: {
    "CONTROL.INPUT": { guard: "isEditable", actions: ["setDraft"] },
    "CONTROL.BLUR": { actions: ["settle", "closeList"] },
    "CONTROL.SETTLE": { actions: ["settle"] },
    "CONTROL.REVERT": { actions: ["revert"] },
    "VALUE.SET": { actions: ["setValue"] },
    "OPEN.SET": { actions: ["setOpen"] },
    "OPEN.SYNC": [{ guard: "isOpen", target: "open" }, { target: "closed" }],
    "FORM.RESET": { actions: ["restoreInitialValue"] },
  },

  states: {
    closed: {
      on: {
        "CONTROL.CLICK": { guard: "isEditable", actions: ["openList"] },
        "LIST.OPEN": { guard: "isEditable", actions: ["openList"] },
        "TRIGGER.CLICK": { guard: "isEditable", actions: ["openList", "focusControl"] },
      },
    },
    open: {
      entry: ["revealHighlighted"],
      effects: ["trackSurfaceDir", "trackDismissable", "trackAnchorPosition", "trackScrollEdges"],
      on: {
        "TRIGGER.CLICK": { actions: ["closeList", "focusControl"] },
        "HIGHLIGHT.MOVE": { actions: ["moveHighlight"] },
        "HIGHLIGHT.PAGE": { actions: ["pageHighlight"] },
        "HIGHLIGHT.COMMIT": { actions: ["commitHighlighted"] },
        "ITEM.POINTERMOVE": { actions: ["pointHighlight"] },
        "ITEM.CLICK": { actions: ["chooseItem"] },
        // The text stays: the blur that follows, or a second Escape, decides on it.
        "CONTENT.DISMISS": { actions: ["closeList"] },
        "POSITION.SYNC": { actions: ["syncPlacement"] },
      },
    },
  },

  implementations: {
    guards: {
      isEditable: ({ computed }) => computed("isEditable"),
      isOpen: ({ context }) => context.get("open"),
    },

    actions: {
      setDraft(params) {
        const { context, event } = params;
        if (event.type !== "CONTROL.INPUT") return;
        context.set("draft", event.text);
        openWith(params, null);
      },

      openList(params) {
        const { context, event } = params;
        openWith(params, context.get("value"));
        if (event.type !== "LIST.OPEN") return;
        const options = getOptions(params);
        if (getActiveIndex(params, options) !== -1) return;
        moveTo(params, options, event.end === "first" ? 0 : options.length - 1);
      },

      closeList({ context }) {
        context.set("open", false);
      },

      focusControl({ scope }) {
        focusElement(getControlEl(scope));
      },

      settle: settleDraft,

      revert({ context }) {
        context.set("draft", null);
      },

      moveHighlight(params) {
        const { event, prop } = params;
        if (event.type !== "HIGHLIGHT.MOVE") return;
        const options = getOptions(params);
        const next = getNextIndex(getActiveIndex(params, options), event.action, {
          count: options.length,
          loop: prop("loopFocus"),
        });
        moveTo(params, options, next);
      },

      pageHighlight(params) {
        const { event } = params;
        if (event.type !== "HIGHLIGHT.PAGE") return;
        const options = getOptions(params);
        const target = getActiveIndex(params, options) + event.direction * PAGE_SIZE;
        moveTo(params, options, Math.min(Math.max(target, 0), options.length - 1));
      },

      pointHighlight(params) {
        const { context, event, prop } = params;
        if (event.type !== "ITEM.POINTERMOVE") return;
        // A mouse resting on the list must not replace a free text at the next Enter.
        if (prop("allowCustomValue") && context.get("draft") !== null) return;
        context.set("highlightedValue", event.value);
      },

      commitHighlighted(params) {
        const { context, prop } = params;
        const active = getActiveOption(params, getOptions(params));
        if (active !== null) applyValue(params, active);
        else if (context.get("draft")?.trim() && !prop("allowCustomValue")) return;
        else settleDraft(params);
        context.set("open", false);
      },

      chooseItem(params) {
        const { context, computed, event } = params;
        if (event.type !== "ITEM.CLICK" || !computed("isEditable")) return;
        const option = getOptions(params).find((entry) => entry.value === event.value);
        if (option === undefined) return;
        applyValue(params, option);
        context.set("open", false);
      },

      revealHighlighted(params) {
        const { scope, state } = params;
        if (!state.matches("open")) return;
        const active = getActiveOption(params, getOptions(params));
        const list = getListEl(scope);
        if (active === null || list === null || list.scrollHeight <= list.clientHeight) return;
        getItemEl(scope, active.value)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      },

      announceResults(params) {
        const { context, prop, scope } = params;
        if (!context.get("open") || context.get("draft") === null || prop("busy")) return;
        if (scope.getRootNode() === null) return;
        getLiveAnnouncer(scope.getDoc()).announce(prop("getResultsText")(getCount(params)));
      },

      setValue(params) {
        const { context, event } = params;
        if (event.type !== "VALUE.SET") return;
        context.set("draft", null);
        context.set("value", event.value);
      },

      setOpen(params) {
        const { context, event } = params;
        if (event.type !== "OPEN.SET") return;
        if (event.open) openWith(params, context.get("value"));
        else context.set("open", false);
      },

      syncPlacement({ context, event }) {
        if (event.type === "POSITION.SYNC") context.set("currentPlacement", event.placement);
      },

      restoreInitialValue(params) {
        const { context, scope } = params;
        context.set("draft", null);
        context.set("value", context.initial("value"));
        // The native reset runs after this listener and writes the control's default back.
        const control = getControlEl(scope);
        if (control !== null) control.defaultValue = getValueText(params);
      },
    },

    effects: {
      // Ahead of the first message: a region filled as it appears is silent.
      prepareAnnouncer({ scope }) {
        if (scope.getRootNode() !== null) getLiveAnnouncer(scope.getDoc());
      },

      trackFormReset({ scope, send }) {
        if (scope.getRootNode() === null) return;
        return addDomEvent(
          getHiddenInputEl(scope)?.form ?? getControlEl(scope)?.form,
          "reset",
          () => send({ type: "FORM.RESET" }),
          { capture: true },
        );
      },

      /**
       * The pad does what the arrows, Enter and Escape do. From a keyboard the same
       * intents are answered `"native"`, so the field's own keydown gets the key.
       */
      captureIntents({ prop, computed, scope, state, send }) {
        const host = prop("intents");
        if (host === null) return;

        return host.pushScope(
          (event) => {
            const control = getControlEl(scope);
            if (control === null || !scope.isActiveElement(control)) return false;
            if (!computed("isEditable")) return false;
            const keyboard = event.source === "keyboard";

            if (!state.matches("open")) {
              // Up and down leave the field, and Enter belongs to the form around it.
              if (event.intent !== "select" || keyboard) return false;
              send({ type: "LIST.OPEN", end: "first" });
              return true;
            }

            switch (event.intent) {
              case "back":
                if (!getLayerStack(control.ownerDocument).isTopMost(getContentId(scope))) {
                  return false;
                }
                if (!keyboard) send({ type: "CONTENT.DISMISS", reason: "back" });
                break;
              case "select":
                if (!keyboard) send({ type: "HIGHLIGHT.COMMIT" });
                break;
              case "moveDown":
              case "moveUp":
                if (!keyboard) {
                  send({
                    type: "HIGHLIGHT.MOVE",
                    action: event.intent === "moveDown" ? "next" : "prev",
                  });
                }
                break;
              case "pageDown":
              case "pageUp":
                if (!keyboard) {
                  send({ type: "HIGHLIGHT.PAGE", direction: event.intent === "pageDown" ? 1 : -1 });
                }
                break;
              default:
                return false;
            }
            return keyboard ? "native" : true;
          },
          { within: () => getControlEl(scope) },
        );
      },

      // Portalled, the surface no longer inherits the direction of the field.
      trackSurfaceDir({ prop, context, scope }) {
        context.set("surfaceDir", resolveDir(prop("dir"), getRootEl(scope)));
      },

      trackDismissable({ prop, scope, send }) {
        return trackDismissableLayer(getContentEl(scope), {
          id: getContentId(scope),
          type: "listbox",
          parentId: prop("parentId"),
          exclude: () => [getRootEl(scope)],
          onDismiss: (reason) => send({ type: "CONTENT.DISMISS", reason }),
        });
      },

      trackAnchorPosition({ prop, scope, send }) {
        const root = getRootEl(scope);
        return trackPosition(root, getPositionerEl(scope), {
          placement: prop("placement"),
          gap: prop("gap"),
          offset: prop("offset"),
          flip: prop("flip"),
          shift: prop("shift"),
          padding: prop("padding"),
          matchWidth: prop("matchWidth"),
          strategy: prop("strategy"),
          boundary: prop("boundary"),
          dir: resolveDir(prop("dir"), root),
          onPositioned: (result) => send({ type: "POSITION.SYNC", placement: result.placement }),
        });
      },

      trackScrollEdges({ scope }) {
        return trackEdges(getListEl(scope));
      },
    },
  },
});
