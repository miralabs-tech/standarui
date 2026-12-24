import { flattenEntries } from "../../collection/options";
import { ariaAttr, boolAttr, dataAttr } from "../../dom/attrs";
import { isComposingEvent } from "../../dom/event";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import type { Align, Side } from "../../positioner/compute-position";
import { parts } from "./combobox.anatomy";
import {
  getContentId,
  getControlId,
  getHiddenInputId,
  getItemGroupLabelId,
  getItemId,
  getListId,
  getPositionerId,
  getRootId,
} from "./combobox.dom";
import {
  getActiveOption,
  getEnabledOptions,
  getValueText,
  getVisibleEntries,
} from "./combobox.list";
import type { ComboboxApi, ComboboxSchema } from "./combobox.types";

export function connect<T extends PropTypes>(
  service: Service<ComboboxSchema>,
  normalize: NormalizeProps<T>,
): ComboboxApi<T> {
  const { context, prop, computed, send, scope } = service;

  const open = context.get("open");
  const value = context.get("value");
  const draft = context.get("draft");
  const valueText = getValueText(service);
  const text = draft ?? valueText;
  const editable = computed("isEditable");
  const disabled = prop("disabled");
  const readOnly = prop("readOnly");
  const invalid = prop("invalid");
  const busy = prop("busy");
  const label = prop("label");

  const entries = getVisibleEntries(service);
  const options = flattenEntries(entries);
  const disabledValues = new Set(
    options.filter((option) => option.disabled === true).map((option) => option.value),
  );
  const highlightedValue = getActiveOption(service, getEnabledOptions(entries))?.value ?? null;

  const placement = context.get("currentPlacement");
  const [side, align = "center"] = placement.split("-") as [Side, Align | undefined];
  const state = open ? "open" : "closed";
  const contentId = getContentId(scope);
  const listId = getListId(scope);

  const stateAttrs = {
    "data-state": state,
    "data-disabled": dataAttr(disabled),
    "data-invalid": dataAttr(invalid),
    "data-readonly": dataAttr(readOnly),
  };

  function onKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || isComposingEvent(event) || !editable) return;
    if (event.ctrlKey || event.metaKey) return;
    const { key } = event;
    const arrow = key === "ArrowDown" || key === "ArrowUp";
    // Shift with an arrow selects text, Alt with one opens or closes the list.
    if (arrow ? event.shiftKey : event.altKey) return;

    if (!open) {
      if (arrow) {
        event.preventDefault();
        send({ type: "LIST.OPEN", end: key === "ArrowDown" ? "first" : "last" });
      } else if (key === "Enter") {
        send({ type: "CONTROL.SETTLE" });
      } else if (key === "Escape" && draft !== null && draft !== valueText) {
        event.preventDefault();
        send({ type: "CONTROL.REVERT" });
      }
      return;
    }

    // Escape belongs to the dismissable layer.
    if (arrow) {
      event.preventDefault();
      if (event.altKey && key === "ArrowUp") send({ type: "HIGHLIGHT.COMMIT" });
      else send({ type: "HIGHLIGHT.MOVE", action: key === "ArrowDown" ? "next" : "prev" });
    } else if (key === "PageDown" || key === "PageUp") {
      event.preventDefault();
      send({ type: "HIGHLIGHT.PAGE", direction: key === "PageDown" ? 1 : -1 });
    } else if (key === "Enter") {
      // Never the form's while the list is out: this Enter answers the list.
      event.preventDefault();
      if (!event.repeat) send({ type: "HIGHLIGHT.COMMIT" });
    } else if (key === "Tab" && highlightedValue !== null) {
      send({ type: "HIGHLIGHT.COMMIT" });
    }
  }

  return {
    open,
    value,
    text,
    query: context.get("query"),
    entries,
    count: options.length,
    highlightedValue,
    busy,
    disabled,
    invalid,
    contentId,

    setValue(next: string | null): void {
      send({ type: "VALUE.SET", value: next });
    },
    setOpen(next: boolean): void {
      send({ type: "OPEN.SET", open: next });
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
        role: "combobox",
        dir: prop("dir"),
        value: text,
        disabled,
        readOnly,
        required: prop("required"),
        form: prop("form"),
        placeholder: prop("placeholder"),
        autoComplete: "off",
        autoCapitalize: "none",
        spellCheck: false,
        "aria-autocomplete": "list",
        "aria-expanded": boolAttr(open),
        // Only while the list is rendered, or the reference points at nothing.
        "aria-controls": open ? listId : undefined,
        "aria-activedescendant":
          highlightedValue === null ? undefined : getItemId(scope, highlightedValue),
        "aria-invalid": ariaAttr(invalid),
        "aria-describedby": prop("describedBy"),
        "aria-label": label,
        onInput(event: Event) {
          if (event.defaultPrevented) return;
          const target = event.target as HTMLInputElement | null;
          if (target !== null) send({ type: "CONTROL.INPUT", text: target.value });
        },
        onClick(event: MouseEvent) {
          if (!event.defaultPrevented) send({ type: "CONTROL.CLICK" });
        },
        onKeyDown,
        onBlur(event: FocusEvent) {
          if (event.defaultPrevented) return;
          // The window lost the focus, not the field: what was typed waits for the return.
          if (scope.isActiveElement(event.currentTarget as Element | null)) return;
          send({ type: "CONTROL.BLUR" });
        },
      }),

    // A pointer's shortcut: the arrows open the list from the field itself.
    getTriggerProps: (): T["button"] =>
      normalize.button({
        ...parts.trigger.attrs,
        "data-state": state,
        "data-disabled": dataAttr(disabled),
        type: "button",
        disabled: !editable,
        tabIndex: -1,
        "aria-hidden": "true",
        "data-snav-ignore": "",
        onMouseDown(event: MouseEvent) {
          if (!event.defaultPrevented) event.preventDefault();
        },
        onClick(event: MouseEvent) {
          if (!event.defaultPrevented) send({ type: "TRIGGER.CLICK" });
        },
      }),

    getHiddenInputProps: (): T["input"] =>
      normalize.input({
        ...parts.hiddenInput.attrs,
        id: getHiddenInputId(scope),
        type: "hidden",
        name: prop("name"),
        form: prop("form"),
        disabled,
        value: value ?? "",
      }),

    getPositionerProps: (): T["element"] =>
      normalize.element({
        ...parts.positioner.attrs,
        id: getPositionerId(scope),
        "data-sui-layer-parent": prop("parentId"),
        "data-state": state,
      }),

    getContentProps: (): T["element"] =>
      normalize.element({
        ...parts.content.attrs,
        id: contentId,
        dir: context.get("surfaceDir") ?? prop("dir"),
        "data-state": state,
        "data-side": side,
        "data-align": align,
        "data-placement": placement,
        "data-busy": dataAttr(busy),
        "data-empty": dataAttr(options.length === 0),
        "data-sui-on-glass": "",
        // Keeps the focus in the field while the pointer works in the list.
        onMouseDown(event: MouseEvent) {
          if (!event.defaultPrevented) event.preventDefault();
        },
      }),

    getListProps: (): T["element"] =>
      normalize.element({
        ...parts.list.attrs,
        id: listId,
        role: "listbox",
        "aria-label": label,
        "aria-labelledby": label === undefined ? getControlId(scope) : undefined,
        "aria-busy": ariaAttr(busy),
        // A listbox with no option is invalid, unless it says it is still loading.
        hidden: options.length === 0 && !busy ? true : undefined,
      }),

    getItemGroupProps: ({ id }): T["element"] =>
      normalize.element({
        ...parts.itemGroup.attrs,
        role: "group",
        "aria-labelledby": getItemGroupLabelId(scope, id),
      }),

    getItemGroupLabelProps: ({ id }): T["element"] =>
      normalize.element({ ...parts.itemGroupLabel.attrs, id: getItemGroupLabelId(scope, id) }),

    getItemProps: (item): T["element"] => {
      const itemDisabled = disabledValues.has(item.value);
      const selected = value === item.value;
      return normalize.element({
        ...parts.item.attrs,
        id: getItemId(scope, item.value),
        role: "option",
        "aria-selected": boolAttr(selected),
        "aria-disabled": ariaAttr(itemDisabled),
        "data-value": item.value,
        "data-state": selected ? "checked" : "unchecked",
        "data-highlighted": dataAttr(highlightedValue === item.value),
        "data-disabled": dataAttr(itemDisabled),
        onPointerMove(event: PointerEvent) {
          if (event.pointerType === "touch" || itemDisabled) return;
          if (highlightedValue !== item.value) {
            send({ type: "ITEM.POINTERMOVE", value: item.value });
          }
        },
        onClick(event: MouseEvent) {
          if (!event.defaultPrevented) send({ type: "ITEM.CLICK", value: item.value });
        },
      });
    },

    getItemIndicatorProps: (item): T["element"] =>
      normalize.element({
        ...parts.itemIndicator.attrs,
        "aria-hidden": "true",
        "data-state": value === item.value ? "checked" : "unchecked",
      }),

    getItemTextProps: (): T["element"] => normalize.element({ ...parts.itemText.attrs }),

    getEmptyProps: (): T["element"] => normalize.element({ ...parts.empty.attrs }),
  };
}
