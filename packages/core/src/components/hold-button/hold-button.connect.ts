import { ariaAttr, dataAttr } from "../../dom/attrs";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { isFocusVisibleModality } from "../../nav";
import { parts } from "./hold-button.anatomy";
import { getRootId } from "./hold-button.dom";
import type { HoldButtonApi, HoldButtonSchema } from "./hold-button.types";

const HOLD_KEYS: ReadonlySet<string> = new Set(["Enter", " "]);

export function connect<T extends PropTypes>(
  service: Service<HoldButtonSchema>,
  normalize: NormalizeProps<T>,
): HoldButtonApi<T> {
  const { context, prop, refs, state: machineState, send, scope } = service;

  const state = machineState.get();
  const disabled = prop("disabled");
  const nativeButton = prop("nativeButton");
  const focusableWhenDisabled = prop("focusableWhenDisabled");
  const focusSource = context.get("focusSource");
  const focusVisible = focusSource !== null && isFocusVisibleModality(focusSource);
  const nativeDisabled = nativeButton && disabled && !focusableWhenDisabled;

  return {
    state,
    disabled,
    focusVisible,

    getRootProps: (): T["button"] =>
      normalize.button({
        ...parts.root.attrs,
        id: getRootId(scope),
        dir: prop("dir"),
        type: nativeButton ? "button" : undefined,
        role: nativeButton ? undefined : "button",
        tabIndex: nativeButton ? undefined : disabled && !focusableWhenDisabled ? -1 : 0,
        disabled: nativeDisabled,
        "aria-disabled": ariaAttr(disabled && !nativeDisabled),
        "data-state": state,
        "data-disabled": dataAttr(disabled),
        "data-focus-visible": dataAttr(focusVisible),
        "data-focus-source": focusSource ?? undefined,
        onClick(event) {
          if (event.defaultPrevented) return;
          send({ type: "ROOT.CLICK", detail: event.detail });
          refs.set("pointerDown", false);
        },
        onKeyDown(event) {
          if (event.defaultPrevented) return;
          if (event.key === "Escape" && (state === "holding" || state === "armed")) {
            event.preventDefault();
            send({ type: "ROOT.ESCAPE" });
            return;
          }
          if (!HOLD_KEYS.has(event.key)) return;
          // Keeps the browser's own click from arming the button, and Space from scrolling.
          event.preventDefault();
          if (!event.repeat) send({ type: "HOLD.START", source: "keyboard" });
        },
        onKeyUp(event) {
          if (event.defaultPrevented || !HOLD_KEYS.has(event.key)) return;
          event.preventDefault();
          send({ type: "HOLD.CANCEL", source: "keyboard" });
        },
        onContextMenu(event) {
          if (refs.get("touch") || state === "holding") event.preventDefault();
        },
        onFocus(event) {
          if (event.defaultPrevented) return;
          send({ type: "ROOT.FOCUS" });
        },
        onBlur(event) {
          if (event.defaultPrevented) return;
          send({ type: "ROOT.BLUR" });
        },
      }),

    getGaugeProps: (): T["element"] =>
      normalize.element({ ...parts.gauge.attrs, "aria-hidden": "true", "data-state": state }),

    getLabelProps: (): T["element"] =>
      normalize.element({ ...parts.label.attrs, "data-state": state }),
  };
}
