import { ariaAttr, dataAttr } from "../../dom/attrs";
import { getFieldKey } from "../../dom/event";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { parts } from "./editable.anatomy";
import { getControlId, getRootId, getTextId, getTriggerId } from "./editable.dom";
import type { EditableApi, EditableSchema } from "./editable.types";

export function connect<T extends PropTypes>(
  service: Service<EditableSchema>,
  normalize: NormalizeProps<T>,
): EditableApi<T> {
  const { context, prop, computed, send, scope } = service;

  const value = context.get("value");
  const disabled = prop("disabled");
  const readOnly = prop("readOnly");
  const invalid = prop("invalid");
  const label = prop("label");
  const editing = context.get("editing") && computed("isEditable");
  const saving = editing && context.get("saving");
  const empty = value === "";
  const text = empty ? (prop("placeholder") ?? "") : value;

  const stateAttrs = {
    "data-disabled": dataAttr(disabled),
    "data-invalid": dataAttr(invalid),
    "data-readonly": dataAttr(readOnly),
  };

  return {
    value,
    editing,
    saving,
    empty,
    text,
    disabled,
    invalid,

    setEditing(next: boolean): void {
      send({ type: "EDITING.SET", editing: next });
    },

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        ...stateAttrs,
        id: getRootId(scope),
        dir: prop("dir"),
        "data-editing": dataAttr(editing),
        "data-empty": dataAttr(empty),
        "data-saving": dataAttr(saving),
      }),

    getTriggerProps: (): T["button"] =>
      normalize.button({
        ...parts.trigger.attrs,
        ...stateAttrs,
        id: getTriggerId(scope),
        type: "button",
        disabled,
        hidden: editing,
        // What is seen stays in the name, behind what names it.
        "aria-label": label === undefined ? undefined : text === "" ? label : `${label}: ${text}`,
        "aria-describedby": prop("describedBy"),
        "data-empty": dataAttr(empty),
        onClick(event: MouseEvent) {
          if (!event.defaultPrevented) send({ type: "TRIGGER.CLICK" });
        },
        // The Enter that committed is still held when the focus lands here.
        onKeyDown(event: KeyboardEvent) {
          if (event.key === "Enter" && event.repeat) event.preventDefault();
        },
      }),

    getTextProps: (): T["element"] =>
      normalize.element({
        ...parts.text.attrs,
        ...stateAttrs,
        id: getTextId(scope),
        hidden: editing,
        "data-empty": dataAttr(empty),
      }),

    getControlProps: (): T["input"] =>
      normalize.input({
        ...parts.control.attrs,
        ...stateAttrs,
        id: getControlId(scope),
        type: "text",
        hidden: !editing,
        value: context.get("draft") ?? value,
        disabled,
        readOnly: readOnly || saving,
        placeholder: prop("placeholder"),
        maxLength: prop("maxLength"),
        autoComplete: "off",
        "aria-label": label,
        "aria-invalid": ariaAttr(invalid),
        "aria-describedby": prop("describedBy"),
        "aria-busy": ariaAttr(saving),
        onInput(event: Event) {
          if (event.defaultPrevented) return;
          const target = event.target as HTMLInputElement | null;
          if (target !== null) send({ type: "CONTROL.INPUT", text: target.value });
        },
        onKeyDown(event: KeyboardEvent) {
          if (event.defaultPrevented) return;
          const key = getFieldKey(event);
          if (key === null) return;
          event.preventDefault();
          if (key === "cancel") {
            send({ type: "CONTROL.CANCEL" });
          } else if (!event.repeat) {
            const { value: typed } = event.currentTarget as HTMLInputElement;
            send({ type: "CONTROL.COMMIT", text: typed });
          }
        },
        onFocus(event: FocusEvent) {
          if (!event.defaultPrevented) send({ type: "CONTROL.FOCUS" });
        },
        onBlur(event: FocusEvent) {
          if (event.defaultPrevented) return;
          const node = event.currentTarget as HTMLInputElement;
          // The window lost the focus, not the field: what was typed waits for the return.
          if (scope.isActiveElement(node)) return;
          send({ type: "CONTROL.BLUR", text: node.value });
        },
      }),
  };
}
