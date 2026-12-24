import { addDomEvent } from "../../dom/event";
import { timeout } from "../../dom/raf";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { getInputModality, pushEngageScope, trackInputModality } from "../../nav";
import type { InputModality } from "../../types";
import { getControlEl, getHiddenInputEl } from "./number-field.dom";
import { clampValue, formatNumber, parseNumber, stepValue } from "./number-field.format";
import type { NumberFieldSchema } from "./number-field.types";

type Params = MachineParams<NumberFieldSchema>;

const REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 60;

function format(params: Params, value: number | null): string {
  if (value === null) return "";
  return formatNumber(value, params.prop("locale"), params.prop("formatOptions"));
}

/** The value as the draft would commit it, without reporting it. */
function typedValue(params: Params): number | null {
  const { context, prop } = params;
  const value = context.get("value");
  const draft = context.get("draft");
  if (draft === null) return value;
  const locale = prop("locale");
  const options = prop("formatOptions");
  const parsed = parseNumber(draft, locale, options);
  if (parsed === undefined) return value;
  if (parsed === null) return null;
  const shown = parseNumber(formatNumber(parsed, locale, options), locale, options);
  return clampValue(shown ?? parsed, prop("min"), prop("max"));
}

function applyValue(params: Params, next: number | null): void {
  params.context.set("draft", null);
  params.context.set("value", next);
  // Written now because Enter's implicit submission can read the form before a repaint.
  if (params.scope.getRootNode() === null) return;
  const hidden = getHiddenInputEl(params.scope);
  if (hidden !== null) hidden.value = next === null ? "" : String(next);
}

function commitDraft(params: Params): void {
  if (params.context.get("draft") === null) return;
  if (!params.computed("isEditable")) params.context.set("draft", null);
  else applyValue(params, typedValue(params));
}

function stepBy(params: Params, direction: 1 | -1, size: number): void {
  const { prop } = params;
  applyValue(
    params,
    stepValue(typedValue(params), direction, { step: size, min: prop("min"), max: prop("max") }),
  );
}

function isAtLimit(params: Params, direction: 1 | -1): boolean {
  return params.computed(direction > 0 ? "atMax" : "atMin");
}

function stopRepeating({ refs }: Pick<Params, "refs">): void {
  refs.get("stopRepeat")?.();
  refs.set("stopRepeat", null);
}

function scheduleRepeat(params: Params, direction: 1 | -1, delay: number): void {
  const win = params.scope.getDoc().defaultView;
  if (win === null) return;
  params.refs.set(
    "stopRepeat",
    timeout(win, () => params.send({ type: "TRIGGER.REPEAT", direction }), delay),
  );
}

export const machine: Machine<NumberFieldSchema> = createMachine<NumberFieldSchema>({
  props({ props }) {
    const step = props.step ?? 1;
    return {
      step,
      largeStep: step * 10,
      locale: "en-US",
      formatOptions: {},
      disabled: false,
      readOnly: false,
      required: false,
      invalid: false,
      intents: null,
      ...props,
    };
  },

  context({ prop, bindable }) {
    return {
      value: bindable<number | null>(() => ({
        defaultValue: prop("defaultValue") ?? null,
        value: prop("value"),
        onChange: (value) => prop("onValueChange")?.({ value }),
        debugLabel: "number-field value",
      })),
      draft: bindable<string | null>(() => ({ defaultValue: null })),
      focusSource: bindable<InputModality | null>(() => ({ defaultValue: null })),
    };
  },

  computed: {
    text: (params) => params.context.get("draft") ?? format(params, params.context.get("value")),
    isEditable: ({ prop }) => !prop("disabled") && !prop("readOnly"),
    atMin: (params) => {
      const min = params.prop("min");
      const value = typedValue(params);
      return min !== undefined && value !== null && value <= min;
    },
    atMax: (params) => {
      const max = params.prop("max");
      const value = typedValue(params);
      return max !== undefined && value !== null && value >= max;
    },
  },

  refs() {
    return { entryValue: null, stopRepeat: null, repeated: false };
  },

  initialState() {
    return "idle";
  },

  effects: ["trackModality", "trackFormReset", "trackRepeat"],

  on: {
    "CONTROL.FOCUS": { target: "focused", actions: ["captureFocusSource"] },
    "CONTROL.INPUT": { guard: "isEditable", actions: ["setDraft"] },
    "CONTROL.COMMIT": { actions: ["commit"] },
    "CONTROL.REVERT": { actions: ["revert"] },
    "CONTROL.STEP": { guard: "isEditable", actions: ["step"] },
    "TRIGGER.PRESS": { guard: "isEditable", actions: ["startRepeat"] },
    "TRIGGER.REPEAT": { actions: ["repeatStep"] },
    "TRIGGER.RELEASE": { actions: ["stopRepeat"] },
    "TRIGGER.CLICK": { guard: "isEditable", actions: ["clickStep"] },
    "VALUE.SET": { guard: "isEditable", actions: ["setValue"] },
    "FORM.RESET": { actions: ["restoreInitialValue"] },
  },

  states: {
    idle: {},

    focused: {
      effects: ["captureSelectIntent"],
      on: {
        "CONTROL.BLUR": { target: "idle", actions: ["commit", "clearFocusSource"] },
        "ENGAGE.START": { guard: "canEngage", target: "engaged" },
      },
    },

    engaged: {
      entry: ["snapshotValue"],
      effects: ["captureEngageIntents"],
      on: {
        "CONTROL.BLUR": { target: "idle", actions: ["commit", "clearFocusSource"] },
        "ENGAGE.END": [
          {
            guard: ({ event }) => event.type === "ENGAGE.END" && event.committed,
            target: "focused",
            actions: ["commit"],
          },
          { target: "focused", actions: ["restoreValue"] },
        ],
      },
    },
  },

  implementations: {
    guards: {
      isEditable: ({ computed }) => computed("isEditable"),
      canEngage: ({ prop, computed }) => computed("isEditable") && prop("intents") !== null,
    },

    actions: {
      captureFocusSource({ context, scope }) {
        if (scope.getRootNode() === null) return;
        context.set("focusSource", getInputModality(scope.getDoc()));
      },
      clearFocusSource({ context }) {
        context.set("focusSource", null);
      },
      setDraft({ context, event }) {
        if (event.type === "CONTROL.INPUT") context.set("draft", event.text);
      },
      commit: commitDraft,
      revert({ context }) {
        context.set("draft", null);
      },
      step(params) {
        const { event, prop } = params;
        if (event.type !== "CONTROL.STEP") return;
        stepBy(params, event.direction, prop(event.large ? "largeStep" : "step"));
      },
      startRepeat(params) {
        const { event } = params;
        if (event.type !== "TRIGGER.PRESS") return;
        stopRepeating(params);
        params.refs.set("repeated", false);
        scheduleRepeat(params, event.direction, REPEAT_DELAY_MS);
      },
      repeatStep(params) {
        const { event, computed, prop, refs } = params;
        if (event.type !== "TRIGGER.REPEAT") return;
        if (!computed("isEditable") || isAtLimit(params, event.direction)) {
          stopRepeating(params);
          return;
        }
        refs.set("repeated", true);
        stepBy(params, event.direction, prop("step"));
        scheduleRepeat(params, event.direction, REPEAT_INTERVAL_MS);
      },
      stopRepeat: stopRepeating,
      clickStep(params) {
        const { event, refs, prop } = params;
        if (event.type !== "TRIGGER.CLICK") return;
        if (refs.get("repeated")) {
          refs.set("repeated", false);
          return;
        }
        if (!isAtLimit(params, event.direction)) stepBy(params, event.direction, prop("step"));
      },
      setValue(params) {
        if (params.event.type === "VALUE.SET") applyValue(params, params.event.value);
      },
      snapshotValue(params) {
        commitDraft(params);
        params.refs.set("entryValue", typedValue(params));
      },
      restoreValue(params) {
        applyValue(params, params.refs.get("entryValue"));
      },
      restoreInitialValue(params) {
        const initial = params.context.initial("value");
        // The native reset runs after this listener and writes the control's default back.
        const control = getControlEl(params.scope);
        if (control !== null) control.defaultValue = format(params, initial);
        applyValue(params, initial);
      },
    },

    effects: {
      trackModality({ scope }) {
        if (scope.getRootNode() === null) return;
        return trackInputModality(scope.getDoc());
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
      trackRepeat(params) {
        return () => stopRepeating(params);
      },
      // Never from a keyboard: Enter in a field belongs to the form around it.
      captureSelectIntent({ prop, computed, send }) {
        const host = prop("intents");
        if (host === null) return;
        return host.pushScope((event) => {
          if (event.intent !== "select" || event.source === "keyboard") return false;
          if (!computed("isEditable")) return false;
          send({ type: "ENGAGE.START" });
          return true;
        });
      },
      captureEngageIntents({ prop, send }) {
        const host = prop("intents");
        if (host === null) return;
        return pushEngageScope(host, {
          onAdjust: (intent) => {
            if (intent === "moveUp" || intent === "pageUp") {
              send({ type: "CONTROL.STEP", direction: 1, large: intent === "pageUp" });
            } else if (intent === "moveDown" || intent === "pageDown") {
              send({ type: "CONTROL.STEP", direction: -1, large: intent === "pageDown" });
            }
          },
          onRelease: (committed) => send({ type: "ENGAGE.END", committed }),
        });
      },
    },
  },
});
