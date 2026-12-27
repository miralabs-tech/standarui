import { contains } from "../../dom/query";
import { raf } from "../../dom/raf";
import { focusWentElsewhere, restoreFocus } from "../../focus/restore-focus";
import { getLayerStack, type Layer } from "../../interaction/layer-stack";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { focusElement } from "../../nav";
import { getControlEl, getTriggerEl } from "./editable.dom";
import type { EditableSchema } from "./editable.types";

type Params = MachineParams<EditableSchema>;

function isStillShown(layer: Layer): boolean {
  const doc = layer.node.ownerDocument;
  return (
    getLayerStack(doc).get(layer.id) !== undefined ||
    layer.node.getAnimations().some((animation) => animation.playState === "running")
  );
}

function focusControl({ scope, refs }: Params, control: HTMLInputElement): void {
  const active = scope.getActiveElement();
  focusElement(control);
  if (!scope.isActiveElement(control)) return;
  if (active !== null && active !== control && active !== scope.getDoc().body) {
    refs.set("previous", active);
  }
  control.select();
}

function commit(params: Params): void {
  const { context, event, prop, refs, send } = params;
  if (event.type !== "CONTROL.COMMIT" && event.type !== "CONTROL.BLUR") return;
  if (context.get("saving") || refs.get("committing") || !context.get("editing")) return;

  const value = event.text.trim();
  if (value === "" || value === context.get("value") || event.text === context.get("value")) {
    context.set("editing", false);
    return;
  }

  context.set("draft", event.text);
  const session = refs.get("session");
  let result: PromiseLike<unknown> | undefined;
  refs.set("committing", true);
  try {
    result = prop("onCommit")?.({ value }) as PromiseLike<unknown> | undefined;
  } finally {
    refs.set("committing", false);
  }
  const run = refs.get("run") + 1;
  refs.set("run", run);

  if (typeof result?.then !== "function") {
    context.set("value", value);
    context.set("editing", false);
    return;
  }

  context.set("saving", true);
  const settle = (ok: boolean): void => {
    if (refs.get("run") === run) send({ type: "COMMIT.SETTLE", ok, value, session });
  };
  Promise.resolve(result).then(
    () => settle(true),
    (error: unknown) => {
      settle(false);
      throw error;
    },
  );
}

function release({ context, refs, scope }: Params): void {
  const focused = refs.get("focused");
  const previous = refs.get("previous");
  refs.set("session", refs.get("session") + 1);
  refs.set("focused", false);
  refs.set("previous", null);
  context.set("draft", null);
  context.set("saving", false);
  if (!focused || scope.getRootNode() === null) return;

  const control = getControlEl(scope);
  if (focusWentElsewhere(scope.getDoc(), control, scope.getActiveElement())) return;
  const trigger = getTriggerEl(scope);
  // Ahead of the adapter's paint: a hidden button takes no focus.
  if (trigger !== null) trigger.hidden = false;
  restoreFocus(trigger !== null && !trigger.disabled ? trigger : (previous ?? trigger), control);
}

export const machine: Machine<EditableSchema> = createMachine<EditableSchema>({
  props({ props }) {
    return {
      disabled: false,
      readOnly: false,
      invalid: false,
      intents: null,
      ...props,
    };
  },

  context({ prop, bindable }) {
    return {
      value: bindable<string>(() => ({
        defaultValue: prop("defaultValue") ?? "",
        value: prop("value"),
        debugLabel: "editable value",
      })),
      editing: bindable<boolean>(() => ({
        defaultValue: prop("defaultEditing") ?? false,
        value: prop("editing"),
        onChange: (editing) => prop("onEditingChange")?.({ editing }),
        debugLabel: "editable editing",
      })),
      draft: bindable<string | null>(() => ({ defaultValue: null })),
      saving: bindable<boolean>(() => ({ defaultValue: false })),
    };
  },

  computed: {
    isEditable: ({ prop }) => !prop("disabled") && !prop("readOnly"),
  },

  refs() {
    return { run: 0, session: 0, committing: false, focused: false, previous: null };
  },

  initialState({ prop }) {
    const editing = prop("editing") ?? prop("defaultEditing") ?? false;
    return editing && !prop("disabled") && !prop("readOnly") ? "editing" : "idle";
  },

  entry: ["dropEditing"],
  effects: ["trackWork"],

  watch({ context, prop, track, send }) {
    track(
      () => [context.get("editing"), prop("disabled"), prop("readOnly")],
      () => send({ type: "EDITING.SYNC" }),
    );
  },

  on: {
    "TRIGGER.CLICK": { guard: "isEditable", actions: ["open"] },
    "EDITING.SET": { actions: ["setEditing"] },
    "COMMIT.SETTLE": { actions: ["settleCommit"] },
  },

  states: {
    idle: {
      on: {
        "EDITING.SYNC": [{ guard: "shouldEdit", target: "editing" }, { actions: ["dropEditing"] }],
      },
    },
    editing: {
      effects: ["takeFocus", "captureIntents"],
      exit: ["release"],
      on: {
        "EDITING.SYNC": { guard: "!shouldEdit", target: "idle", actions: ["dropEditing"] },
        "CONTROL.INPUT": { actions: ["setDraft"] },
        "CONTROL.FOCUS": { actions: ["markFocused"] },
        "CONTROL.BLUR": { actions: ["markLeft", "commit"] },
        "CONTROL.COMMIT": { actions: ["commit"] },
        "CONTROL.CANCEL": { actions: ["cancel"] },
      },
    },
  },

  implementations: {
    guards: {
      isEditable: ({ computed }) => computed("isEditable"),
      shouldEdit: ({ context, computed }) => context.get("editing") && computed("isEditable"),
    },

    actions: {
      open({ context }) {
        context.set("editing", true);
      },
      setEditing({ context, computed, event }) {
        if (event.type !== "EDITING.SET") return;
        if (event.editing && !computed("isEditable")) return;
        context.set("editing", event.editing);
      },
      dropEditing({ context, computed }) {
        if (!computed("isEditable")) context.set("editing", false);
      },
      setDraft({ context, event }) {
        if (event.type === "CONTROL.INPUT" && !context.get("saving")) {
          context.set("draft", event.text);
        }
      },
      markFocused({ refs }) {
        refs.set("focused", true);
      },
      markLeft({ refs }) {
        refs.set("focused", false);
      },
      commit,
      cancel({ context }) {
        if (context.get("saving")) return;
        context.set("draft", null);
        context.set("editing", false);
      },
      settleCommit({ context, event, refs }) {
        if (event.type !== "COMMIT.SETTLE") return;
        if (event.ok) context.set("value", event.value);
        if (event.session !== refs.get("session")) return;
        context.set("saving", false);
        if (event.ok) context.set("editing", false);
      },
      release,
    },

    effects: {
      trackWork({ refs }) {
        return () => refs.set("run", refs.get("run") + 1);
      },

      // A menu that opened the field gives the focus back as it closes: take it after.
      takeFocus(params) {
        const { scope } = params;
        if (scope.getRootNode() === null) return;
        const control = getControlEl(scope);
        const win = scope.getDoc().defaultView;
        if (control === null || win === null) return;
        control.hidden = false;

        const menus = new Set<Layer>();
        let cancel: VoidFunction | undefined;
        const step = (): void => {
          const active = scope.getActiveElement();
          for (const layer of getLayerStack(scope.getDoc()).layers()) {
            if (layer.type !== "menu" || contains(layer.node, control)) continue;
            if (contains(layer.node, active)) menus.add(layer);
          }
          if ([...menus].some(isStillShown)) cancel = raf(win, step);
          else focusControl(params, control);
        };
        step();
        return () => cancel?.();
      },

      // From a keyboard the intents are answered `"native"`: the control's keydown has them.
      captureIntents({ prop, scope, send }) {
        const host = prop("intents");
        if (host === null || scope.getRootNode() === null) return;
        return host.pushScope(
          (event) => {
            const control = getControlEl(scope);
            if (control === null || !scope.isActiveElement(control)) return false;
            if (event.intent !== "select" && event.intent !== "back") return false;
            if (event.source === "keyboard") return "native";
            if (!event.repeat) {
              send(
                event.intent === "select"
                  ? { type: "CONTROL.COMMIT", text: control.value }
                  : { type: "CONTROL.CANCEL" },
              );
            }
            return true;
          },
          { within: () => getControlEl(scope) },
        );
      },
    },
  },
});
