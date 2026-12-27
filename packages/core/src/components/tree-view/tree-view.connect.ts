import { getTreeKeyAction } from "../../collection/tree";
import { ariaAttr, boolAttr, dataAttr } from "../../dom/attrs";
import { isPlainTarget } from "../../dom/control";
import { isComposingEvent } from "../../dom/event";
import { contains } from "../../dom/query";
import { resolveDir } from "../../dom/text-dir";
import { getRovingKeyAction } from "../../focus/roving-focus";
import { isTypeaheadKey } from "../../interaction/typeahead";
import type { HTMLProps, NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { isFocusVisibleModality } from "../../nav";
import { parts } from "./tree-view.anatomy";
import {
  getContentEl,
  getContentId,
  getItemId,
  getLabelId,
  getNoteId,
  getRootId,
  ITEM_SELECTOR,
} from "./tree-view.dom";
import type { TreeViewApi, TreeViewItemProps, TreeViewSchema } from "./tree-view.types";

export function connect<T extends PropTypes>(
  service: Service<TreeViewSchema>,
  normalize: NormalizeProps<T>,
): TreeViewApi<T> {
  const { context, computed, prop, send, scope } = service;

  const value = context.get("value");
  const expanded = context.get("expanded");
  const highlightedValue = context.get("highlightedValue");
  const disabled = prop("disabled");
  const dir = prop("dir");
  const multiple = computed("multiple");
  const itemCount = context.get("itemCount");
  const empty = itemCount === 0;
  const focusSource = context.get("focusSource");
  const focusVisible = focusSource !== null && isFocusVisibleModality(focusSource);
  const tabbableValue = context.get("tabbableValue");

  const isSelected = (item: string): boolean => value.includes(item);

  function isTabStop(item: TreeViewItemProps, itemDisabled: boolean): boolean {
    if (itemCount !== -1) return item.value === tabbableValue;
    // Before the collection is read (server render), the first row: the selected one may be
    // inside a collapsed branch, and the tree must be reachable.
    return item.level === 1 && item.position === 1 && !itemDisabled;
  }

  function onContentKeyDown(event: KeyboardEvent): void {
    if (isComposingEvent(event)) return;
    if (event.key === "Tab") return;
    if (event.defaultPrevented) return;
    const target = event.target as Element;
    // A surface opened from a row is portalled, and React bubbles its keys up to here.
    if (!contains(event.currentTarget as Element, target) || !target.matches(ITEM_SELECTOR)) return;

    const { key } = event;
    const mod = event.ctrlKey || event.metaKey;

    if (key === " ") {
      event.preventDefault();
      return;
    }

    if (key === "Enter") {
      if (mod || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (!event.repeat && target.getAttribute("aria-disabled") !== "true") {
        send({ type: "ITEM.ACTIVATE" });
      }
      return;
    }

    if (mod && (key === "a" || key === "A")) {
      if (!multiple || disabled) return;
      event.preventDefault();
      send({ type: "SELECTION.ALL" });
      return;
    }

    if (key === "PageUp" || key === "PageDown") {
      event.preventDefault();
      send({
        type: "HIGHLIGHT.PAGE",
        delta: key === "PageDown" ? 1 : -1,
        extend: event.shiftKey,
      });
      return;
    }

    const quiet = mod && !event.shiftKey;
    const action = getRovingKeyAction(key, { orientation: "vertical" });
    if (action !== null) {
      event.preventDefault();
      send({ type: "HIGHLIGHT.MOVE", action, extend: event.shiftKey, quiet });
      return;
    }

    // Alt+arrow stays the browser's history navigation.
    if ((key === "ArrowLeft" || key === "ArrowRight") && !event.altKey) {
      const branch = getTreeKeyAction(key, resolveDir(dir, getContentEl(scope)));
      if (branch === null) return;
      event.preventDefault();
      send({ type: "BRANCH.ACTION", action: branch, extend: event.shiftKey, quiet });
      return;
    }

    if (mod || event.altKey) return;

    // Ahead of the typeahead, which would otherwise take it for a character.
    if (key === "*") {
      event.preventDefault();
      send({ type: "SIBLINGS.EXPAND" });
      return;
    }

    if (prop("typeahead") && isTypeaheadKey(key)) {
      event.preventDefault();
      send({ type: "TYPEAHEAD.KEY", key });
    }
  }

  function onContentKeyUp(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.key !== " " || event.altKey) return;
    const target = event.target as Element;
    if (!contains(event.currentTarget as Element, target) || !target.matches(ITEM_SELECTOR)) return;
    if (target.getAttribute("aria-disabled") === "true") return;
    event.preventDefault();
    send(event.shiftKey ? { type: "SELECTION.EXTEND" } : { type: "ITEM.TOGGLE" });
  }

  function itemProps(item: TreeViewItemProps): HTMLProps {
    const itemDisabled = disabled || item.disabled === true;
    const selected = isSelected(item.value);
    const highlighted = !itemDisabled && highlightedValue === item.value;
    const branch = item.expanded !== undefined;

    return {
      id: getItemId(scope, item.value),
      role: "treeitem",
      tabIndex: isTabStop(item, itemDisabled) ? 0 : -1,
      "aria-level": item.level,
      "aria-posinset": item.position,
      "aria-setsize": item.size,
      "aria-expanded": branch ? boolAttr(item.expanded) : undefined,
      "aria-selected": boolAttr(selected),
      "aria-disabled": ariaAttr(itemDisabled),
      "aria-busy": ariaAttr(item.busy),
      "aria-describedby": item.note === true ? getNoteId(scope, item.value) : undefined,
      "data-value": item.value,
      "data-label": item.label,
      "data-state": selected ? "selected" : "unselected",
      "data-branch": dataAttr(branch),
      "data-expanded": dataAttr(item.expanded),
      "data-level": String(item.level),
      "data-highlighted": dataAttr(highlighted),
      "data-disabled": dataAttr(itemDisabled),
      "data-focus-visible": dataAttr(highlighted && focusVisible),
      "data-focus-source": highlighted ? (focusSource ?? undefined) : undefined,
      style: { "--sui-tree-view-level": String(item.level) },
      onClick(event) {
        if (event.defaultPrevented || itemDisabled) return;
        if (!isPlainTarget(event.target as Element, event.currentTarget as Element)) return;
        send({
          type: "ITEM.CLICK",
          value: item.value,
          shift: event.shiftKey,
          toggle: event.ctrlKey || event.metaKey,
        });
      },
      onFocus(event) {
        if (event.defaultPrevented) return;
        if (!contains(event.currentTarget as Element, event.target as Element)) return;
        send({ type: "ITEM.FOCUS", value: item.value });
      },
    };
  }

  return {
    value,
    expanded,
    highlightedValue,
    selectionMode: prop("selectionMode"),
    disabled,
    empty,
    isSelected,
    isExpanded: (item: string): boolean => expanded.includes(item),

    setValue(next: readonly string[]): void {
      send({ type: "VALUE.SET", value: next });
    },

    setExpanded(next: readonly string[]): void {
      send({ type: "EXPANDED.SET", expanded: next });
    },

    setHighlightedValue(next: string | null): void {
      send({ type: "HIGHLIGHT.SET", value: next });
    },

    select(next: string): void {
      send({ type: "SELECTION.SELECT", value: next });
    },

    toggle(next: string): void {
      send({ type: "ITEM.TOGGLE", value: next });
    },

    selectAll(): void {
      send({ type: "SELECTION.ALL" });
    },

    clearSelection(): void {
      send({ type: "SELECTION.CLEAR" });
    },

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        id: getRootId(scope),
        dir,
        "data-disabled": dataAttr(disabled),
      }),

    getLabelProps: (): T["element"] =>
      normalize.element({ ...parts.label.attrs, id: getLabelId(scope) }),

    getContentProps: (): T["element"] =>
      normalize.element({
        ...parts.content.attrs,
        id: getContentId(scope),
        role: "tree",
        dir,
        "aria-multiselectable": ariaAttr(multiple),
        "aria-labelledby": context.get("hasLabel") ? getLabelId(scope) : undefined,
        "aria-label": context.get("hasLabel") ? undefined : prop("label"),
        "aria-disabled": ariaAttr(disabled),
        tabIndex: empty ? 0 : undefined,
        "data-empty": dataAttr(empty),
        "data-disabled": dataAttr(disabled),
        "data-snav": "container",
        "data-snav-enter": "tabbable",
        onKeyDown: onContentKeyDown,
        onKeyUp: onContentKeyUp,
        onFocusOut(event) {
          if (event.defaultPrevented) return;
          const next = event.relatedTarget as HTMLElement | null;
          if (contains(event.currentTarget as HTMLElement | null, next)) return;
          send({ type: "CONTENT.BLUR" });
        },
      }),

    getItemProps: (item: TreeViewItemProps): T["element"] =>
      normalize.element({ ...parts.item.attrs, ...itemProps(item) }),

    getItemIndicatorProps: (indicator): T["element"] =>
      normalize.element({
        ...parts.itemIndicator.attrs,
        "aria-hidden": ariaAttr(true),
        "data-branch": dataAttr(indicator.expanded !== undefined),
        "data-expanded": dataAttr(indicator.expanded),
      }),

    getItemTextProps: (): T["element"] => normalize.element({ ...parts.itemText.attrs }),

    getNoteProps: (note): T["element"] =>
      normalize.element({
        ...parts.note.attrs,
        id: getNoteId(scope, note.value),
        "data-level": String(note.level),
        style: { "--sui-tree-view-level": String(note.level) },
      }),
  };
}
