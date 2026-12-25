import { flattenEntries, getOptionMove } from "../../collection/options";
import { ariaAttr, boolAttr, dataAttr } from "../../dom/attrs";
import { isComposingEvent } from "../../dom/event";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { parts } from "./command-palette.anatomy";
import { getControlId, getItemGroupLabelId, getItemId, getListId } from "./command-palette.dom";
import { getActiveOption, getVisibleEntries } from "./command-palette.list";
import type { CommandPaletteApi, CommandPaletteSchema } from "./command-palette.types";

export function connect<T extends PropTypes>(
  service: Service<CommandPaletteSchema>,
  normalize: NormalizeProps<T>,
): CommandPaletteApi<T> {
  const { context, prop, send, scope } = service;

  const query = context.get("query");
  const busy = prop("busy");
  const label = prop("label");
  const entries = getVisibleEntries(service);
  const options = new Map(flattenEntries(entries).map((option) => [option.value, option]));
  const highlightedOption = getActiveOption(service);
  const listId = getListId(scope);
  // A listbox with no option is invalid, unless it says it is still loading.
  const listed = options.size > 0 || busy;

  function onKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || isComposingEvent(event)) return;
    if (event.ctrlKey || event.metaKey) return;

    if (event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) send({ type: "HIGHLIGHT.COMMIT", secondary: event.altKey });
      return;
    }
    const move = getOptionMove(event.key);
    if (move === null || event.shiftKey || event.altKey) return;
    event.preventDefault();
    send({ type: "HIGHLIGHT.MOVE", move });
  }

  return {
    query,
    entries,
    count: options.size,
    highlightedOption,
    busy,

    // No id: the part is worn by the surface around the palette, which has its own.
    getContentProps: (): T["element"] =>
      normalize.element({
        ...parts.content.attrs,
        "data-busy": dataAttr(busy),
        "data-empty": dataAttr(options.size === 0),
      }),

    getControlProps: (): T["input"] =>
      normalize.input({
        ...parts.control.attrs,
        id: getControlId(scope),
        type: "text",
        role: "combobox",
        value: query,
        placeholder: prop("placeholder"),
        autoComplete: "off",
        autoCapitalize: "none",
        spellCheck: false,
        "aria-autocomplete": "list",
        "aria-expanded": boolAttr(listed),
        "aria-controls": listId,
        "aria-activedescendant":
          highlightedOption === null ? undefined : getItemId(scope, highlightedOption.value),
        "aria-label": label,
        onInput(event: Event) {
          if (event.defaultPrevented) return;
          const target = event.target as HTMLInputElement | null;
          if (target !== null) send({ type: "CONTROL.INPUT", text: target.value });
        },
        onKeyDown,
      }),

    getListProps: (): T["element"] =>
      normalize.element({
        ...parts.list.attrs,
        id: listId,
        role: "listbox",
        // Some engines make a scroller with no tab stop inside it a tab stop of its own.
        tabIndex: -1,
        "aria-label": label,
        "aria-busy": ariaAttr(busy),
        hidden: listed ? undefined : true,
        // Keeps the focus in the field while the pointer works in the list.
        onMouseDown(event: MouseEvent) {
          if (!event.defaultPrevented) event.preventDefault();
        },
      }),

    getItemGroupProps: ({ id }): T["element"] =>
      normalize.element({
        ...parts.itemGroup.attrs,
        role: "group",
        "aria-labelledby": getItemGroupLabelId(scope, id),
      }),

    getItemGroupLabelProps: ({ id }): T["element"] =>
      normalize.element({ ...parts.itemGroupLabel.attrs, id: getItemGroupLabelId(scope, id) }),

    getItemProps: ({ value }): T["element"] => {
      const option = options.get(value);
      const disabled = option?.disabled === true;
      const highlighted = highlightedOption?.value === value;
      return normalize.element({
        ...parts.item.attrs,
        id: getItemId(scope, value),
        role: "option",
        "aria-selected": boolAttr(highlighted),
        "aria-disabled": ariaAttr(disabled),
        "aria-description": option?.secondaryLabel,
        "data-value": value,
        "data-highlighted": dataAttr(highlighted),
        "data-disabled": dataAttr(disabled),
        onPointerMove(event: PointerEvent) {
          if (event.pointerType === "touch" || disabled || highlighted) return;
          send({ type: "ITEM.POINTERMOVE", value });
        },
        onClick(event: MouseEvent) {
          if (event.defaultPrevented) return;
          send({ type: "ITEM.CLICK", value, secondary: event.altKey });
        },
      });
    },

    getItemTextProps: (): T["element"] => normalize.element({ ...parts.itemText.attrs }),

    getEmptyProps: (): T["element"] => normalize.element({ ...parts.empty.attrs }),

    getFooterProps: (): T["element"] => normalize.element({ ...parts.footer.attrs }),
  };
}
