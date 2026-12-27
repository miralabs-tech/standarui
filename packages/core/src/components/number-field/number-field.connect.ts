import { ariaAttr, dataAttr } from "../../dom/attrs";
import { isComposingEvent, isPrimaryPointer } from "../../dom/event";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { isFocusVisibleModality } from "../../nav";
import { parts } from "./number-field.anatomy";
import { getControlId, getHiddenInputId, getRootId } from "./number-field.dom";
import { formatNumber } from "./number-field.format";
import type { NumberFieldApi, NumberFieldSchema } from "./number-field.types";

export function connect<T extends PropTypes>(
  service: Service<NumberFieldSchema>,
  normalize: NormalizeProps<T>,
): NumberFieldApi<T> {
  const { context, prop, computed, state, send, scope } = service;

  const value = context.get("value");
  const draft = context.get("draft");
  const text = computed("text");
  const editable = computed("isEditable");
  const atMin = computed("atMin");
  const atMax = computed("atMax");
  const disabled = prop("disabled");
  const readOnly = prop("readOnly");
  const invalid = prop("invalid");
  const min = prop("min");
  const max = prop("max");
  const locale = prop("locale");
  const options = prop("formatOptions");
  const valueText = value === null ? undefined : formatNumber(value, locale, options);
  const engaged = state.matches("engaged");
  const focused = !state.matches("idle");
  const focusSource = focused ? context.get("focusSource") : null;
  const focusVisible = focusSource !== null && isFocusVisibleModality(focusSource);
  // Phone number pads have no minus key, so a field that takes negatives asks for none.
  const inputMode =
    min === undefined || min < 0
      ? undefined
      : new Intl.NumberFormat(locale, options).resolvedOptions().maximumFractionDigits === 0
        ? "numeric"
        : "decimal";

  const stateAttrs = {
    "data-disabled": dataAttr(disabled),
    "data-invalid": dataAttr(invalid),
    "data-readonly": dataAttr(readOnly),
    "data-focus-visible": dataAttr(focusVisible),
    "data-focus-source": focusSource ?? undefined,
    "data-focus": dataAttr(focused),
    "data-engaged": dataAttr(engaged),
  };

  const trigger = (direction: 1 | -1): T["button"] => {
    const release = (): void => send({ type: "TRIGGER.RELEASE" });
    return normalize.button({
      ...(direction > 0 ? parts.incrementTrigger : parts.decrementTrigger).attrs,
      "data-disabled": dataAttr(disabled),
      "data-at-limit": dataAttr(direction > 0 ? atMax : atMin),
      type: "button",
      disabled: !editable,
      tabIndex: -1,
      "aria-hidden": "true",
      "data-snav-ignore": "",
      onMouseDown(event: MouseEvent) {
        if (!event.defaultPrevented) event.preventDefault();
      },
      onPointerDown(event: PointerEvent) {
        if (event.defaultPrevented || !isPrimaryPointer(event)) return;
        send({ type: "TRIGGER.PRESS", direction });
      },
      onPointerUp: release,
      onPointerCancel: release,
      onPointerLeave: release,
      onClick(event: MouseEvent) {
        if (!event.defaultPrevented) send({ type: "TRIGGER.CLICK", direction });
      },
    });
  };

  return {
    value,
    text,
    disabled,
    invalid,
    engaged,
    atMin,
    atMax,
    focusSource,
    focusVisible,

    setValue(next: number | null): void {
      send({ type: "VALUE.SET", value: next });
    },
    clear(): void {
      send({ type: "VALUE.SET", value: null });
    },
    increment(): void {
      send({ type: "CONTROL.STEP", direction: 1, large: false });
    },
    decrement(): void {
      send({ type: "CONTROL.STEP", direction: -1, large: false });
    },

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        ...stateAttrs,
        id: getRootId(scope),
        dir: prop("dir"),
      }),

    getControlProps: (): T["input"] =>
      normalize.input({
        ...parts.control.attrs,
        ...stateAttrs,
        id: getControlId(scope),
        type: "text",
        role: "spinbutton",
        dir: prop("dir"),
        value: text,
        disabled,
        readOnly,
        required: prop("required"),
        form: prop("form"),
        placeholder: prop("placeholder"),
        autoComplete: "off",
        inputMode,
        "aria-valuenow": value ?? undefined,
        "aria-valuemin": min,
        "aria-valuemax": max,
        "aria-valuetext": valueText,
        "aria-invalid": ariaAttr(invalid),
        "aria-describedby": prop("describedBy"),
        onInput(event: Event) {
          if (event.defaultPrevented) return;
          const target = event.target as HTMLInputElement | null;
          if (target !== null) send({ type: "CONTROL.INPUT", text: target.value });
        },
        onKeyDown(event: KeyboardEvent) {
          if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
          if (isComposingEvent(event) || !editable) return;
          const key = event.key;

          if (key === "Enter") {
            send({ type: "CONTROL.COMMIT" });
            return;
          }
          if (key === "Escape") {
            if (draft === null || draft === (valueText ?? "")) return;
            event.preventDefault();
            send({ type: "CONTROL.REVERT" });
            return;
          }
          if (key === "ArrowUp" || key === "ArrowDown" || key === "PageUp" || key === "PageDown") {
            event.preventDefault();
            send({
              type: "CONTROL.STEP",
              direction: key === "ArrowUp" || key === "PageUp" ? 1 : -1,
              large: key === "PageUp" || key === "PageDown",
            });
          }
        },
        onFocus(event: FocusEvent) {
          if (!event.defaultPrevented) send({ type: "CONTROL.FOCUS" });
        },
        onBlur(event: FocusEvent) {
          if (event.defaultPrevented) return;
          // The window lost the focus, not the field. A value held with the pad still lets go.
          const windowOnly = scope.isActiveElement(event.currentTarget as Element | null);
          if (windowOnly && !state.matches("engaged")) return;
          send({ type: "CONTROL.BLUR" });
        },
      }),

    getIncrementTriggerProps: (): T["button"] => trigger(1),
    getDecrementTriggerProps: (): T["button"] => trigger(-1),

    getGlyphProps: (): T["element"] => normalize.element({ ...parts.glyph.attrs }),

    getHiddenInputProps: (): T["input"] =>
      normalize.input({
        ...parts.hiddenInput.attrs,
        id: getHiddenInputId(scope),
        type: "hidden",
        name: prop("name"),
        form: prop("form"),
        disabled,
        value: value === null ? "" : String(value),
      }),
  };
}
