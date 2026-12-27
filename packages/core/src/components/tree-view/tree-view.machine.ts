import { getLiveAnnouncer } from "../../a11y/live-announcer";
import { getNextItem } from "../../collection/dom-collection";
import {
  clearSelection as emptySelectionState,
  extend,
  type SelectionOptions,
  type SelectionState,
  select,
  selectAll,
  toggle,
} from "../../collection/selection";
import { getTreeIntentAction, type TreeAction } from "../../collection/tree";
import { observeChildren } from "../../dom/observers";
import { resolveDir } from "../../dom/text-dir";
import { whenFocusLeft } from "../../focus/focus-left";
import { getInitialIndex, getRemovalIndex, getRovingIntentAction } from "../../focus/roving-focus";
import { trackScrollEdges as trackEdges } from "../../interaction/scroll-edges";
import { createTypeaheadState, getByTypeahead } from "../../interaction/typeahead";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { focusElement, getInputModality, trackInputModality } from "../../nav";
import type { InputModality } from "../../types";
import {
  getContentEl,
  getItemEl,
  getItemEls,
  getItemLabel,
  getItemLevel,
  getItemValue,
  getItemValues,
  getPageSize,
  getParentValues,
  hasLabel,
  isItemDisabled,
  observeNotes,
  ownsFocus,
} from "./tree-view.dom";
import type { TreeViewSchema } from "./tree-view.types";

type Params = MachineParams<TreeViewSchema>;

/** Length-prefixed, so that no character of a value can merge two lists into one key. */
function collectionKey(values: readonly string[]): string {
  let key = "";
  for (const value of values) key += `${value.length}:${value}`;
  return key;
}

const sameSet = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((entry) => b.includes(entry));

function selectionOptions(params: Params): SelectionOptions {
  return { mode: params.computed("multiple") ? "multiple" : "single" };
}

function selectionState(params: Params): SelectionState {
  return { value: params.context.get("value"), anchor: params.refs.get("anchor") };
}

function commitSelection(params: Params, next: SelectionState): void {
  params.context.set("value", next.value);
  params.refs.set("anchor", next.anchor);
}

function orderedEnabled(params: Params): string[] {
  return getItemEls(params.scope)
    .filter((item) => !isItemDisabled(item))
    .map(getItemValue);
}

function commitHighlight(params: Params, value: string | null): void {
  const { context, scope } = params;
  if (scope.getRootNode() !== null) {
    context.set("focusSource", value === null ? null : getInputModality(scope.getDoc()));
  }
  context.set("highlightedValue", value);
}

function revealAndFocus(item: HTMLElement): void {
  focusElement(item, { preventScroll: false });
}

function applyHighlightTarget(
  params: Params,
  target: HTMLElement,
  options: { extend: boolean; quiet: boolean },
): void {
  const value = getItemValue(target);
  const from = params.context.get("highlightedValue");
  commitHighlight(params, value);
  revealAndFocus(target);

  if (options.extend && params.computed("multiple")) {
    commitSelection(
      params,
      extend(
        { ...selectionState(params), anchor: params.refs.get("anchor") ?? from },
        value,
        orderedEnabled(params),
        selectionOptions(params),
      ),
    );
    return;
  }
  if (options.quiet || !params.computed("followFocus")) return;
  commitSelection(params, select(selectionState(params), value, selectionOptions(params)));
}

function setBranches(params: Params, values: readonly string[], open: boolean): void {
  const current = params.context.get("expanded");
  const rest = current.filter((entry) => !values.includes(entry));
  params.context.set("expanded", open ? [...rest, ...values] : rest);
}

function toggleBranch(params: Params, item: HTMLElement): void {
  if (!item.hasAttribute("aria-expanded")) return;
  const value = getItemValue(item);
  setBranches(params, [value], !params.context.get("expanded").includes(value));
}

type BranchStep =
  | { readonly value: string; readonly open: boolean }
  | { readonly target: HTMLElement };

/** What an expand or a collapse would do from the highlighted row; `null` for nothing. */
function getBranchStep(params: Params, action: TreeAction): BranchStep | null {
  const items = getItemEls(params.scope);
  const current = params.context.get("highlightedValue");
  const index = items.findIndex((item) => getItemValue(item) === current);
  const item = items[index];
  if (item === undefined || current === null) return null;

  const branch = item.hasAttribute("aria-expanded");
  const open = branch && params.context.get("expanded").includes(current);
  const level = getItemLevel(item);

  if (action === "expand") {
    if (!branch) return null;
    if (!open) return { value: current, open: true };
    for (const next of items.slice(index + 1)) {
      if (getItemLevel(next) <= level) break;
      if (getItemLevel(next) === level + 1 && !isItemDisabled(next)) return { target: next };
    }
    return null;
  }

  if (open) return { value: current, open: false };
  const parents = getParentValues(items);
  for (let parent = parents.get(current); parent != null; parent = parents.get(parent)) {
    const target = items.find((entry) => getItemValue(entry) === parent);
    if (target !== undefined && !isItemDisabled(target)) return { target };
  }
  return null;
}

/** The nearest ancestor still shown, when the row left because that ancestor collapsed. */
function getCollapsedInto(params: Params, value: string, values: readonly string[]): string | null {
  const parents = params.refs.get("parents");
  const expanded = params.context.get("expanded");
  let collapsed = false;
  for (let parent = parents.get(value); parent != null; parent = parents.get(parent)) {
    if (!values.includes(parent)) continue;
    collapsed ||= !expanded.includes(parent);
    if (!collapsed) return null;
    const item = getItemEl(params.scope, parent);
    if (item !== null && !isItemDisabled(item)) return parent;
  }
  return null;
}

export const machine: Machine<TreeViewSchema> = createMachine<TreeViewSchema>({
  props({ props }) {
    return {
      selectionMode: "single",
      typeahead: true,
      disabled: false,
      intents: null,
      ...props,
    };
  },

  context({ prop, bindable }) {
    return {
      value: bindable<readonly string[]>(() => ({
        defaultValue: prop("defaultValue") ?? [],
        value: prop("value"),
        isEqual: sameSet,
        onChange: (value) => prop("onValueChange")?.({ value }),
        debugLabel: "tree-view value",
      })),
      expanded: bindable<readonly string[]>(() => ({
        defaultValue: prop("defaultExpanded") ?? [],
        value: prop("expanded"),
        isEqual: sameSet,
        onChange: (expanded) => prop("onExpandedChange")?.({ expanded }),
        debugLabel: "tree-view expanded",
      })),
      highlightedValue: bindable<string | null>(() => ({
        defaultValue: null,
        onChange: (value) => prop("onHighlightChange")?.({ value }),
        debugLabel: "tree-view highlightedValue",
      })),
      focusSource: bindable<InputModality | null>(() => ({ defaultValue: null })),
      itemCount: bindable<number>(() => ({ defaultValue: -1 })),
      hasLabel: bindable<boolean>(() => ({ defaultValue: false })),
      tabbableValue: bindable<string | null>(() => ({ defaultValue: null })),
    };
  },

  refs() {
    return {
      anchor: null,
      typeahead: createTypeaheadState(),
      orderedValues: [],
      focused: false,
      parents: new Map<string, string | null>(),
    };
  },

  computed: {
    multiple: ({ prop }) => prop("selectionMode") === "multiple",
    followFocus: ({ prop }) => prop("selectOnHighlight") ?? prop("selectionMode") !== "multiple",
  },

  initialState() {
    return "idle";
  },

  effects: ["trackModality", "trackItems", "trackScrollEdges", "trackNotes", "captureIntents"],

  watch({ context, scope, track, action }) {
    track(
      () => [
        collectionKey(context.get("value")),
        collectionKey(context.get("expanded")),
        context.get("highlightedValue"),
        collectionKey(getItemValues(scope)),
      ],
      () => action(["syncItems"]),
    );
  },

  on: {
    // The focus moves last: `focusElement` re-enters the machine with `ITEM.FOCUS`.
    "ITEM.CLICK": {
      guard: "isItemEnabled",
      actions: ["highlightItem", "applyClick", "focusHighlighted"],
    },
    "ITEM.ACTIVATE": { guard: "isInteractive", actions: ["activateItem"] },
    "ITEM.FOCUS": { actions: ["adoptFocus"] },
    "CONTENT.BLUR": { actions: ["clearFocusSource"] },
    "HIGHLIGHT.MOVE": { guard: "isInteractive", actions: ["moveHighlight"] },
    "HIGHLIGHT.PAGE": { guard: "isInteractive", actions: ["pageHighlight"] },
    "HIGHLIGHT.SET": { actions: ["setHighlight"] },
    "BRANCH.ACTION": { guard: "isInteractive", actions: ["applyBranchAction"] },
    "SIBLINGS.EXPAND": { guard: "isInteractive", actions: ["expandSiblings"] },
    "EXPANDED.SET": { actions: ["setExpanded"] },
    "ITEM.TOGGLE": { guard: "isInteractive", actions: ["toggleItem"] },
    "SELECTION.SELECT": { guard: "isInteractive", actions: ["selectItem"] },
    "SELECTION.EXTEND": { guard: "isInteractive", actions: ["extendToItem"] },
    "SELECTION.ALL": { guard: "isMultiple", actions: ["selectAllItems"] },
    "SELECTION.CLEAR": { actions: ["clearSelection"] },
    "VALUE.SET": { actions: ["setValue"] },
    "TYPEAHEAD.KEY": { guard: "isTypeaheadEnabled", actions: ["typeaheadHighlight"] },
    "ITEMS.SYNC": { actions: ["syncItems"] },
  },

  states: {
    idle: {},
  },

  implementations: {
    guards: {
      isInteractive: ({ prop }) => !prop("disabled"),
      isMultiple: ({ prop, computed }) => !prop("disabled") && computed("multiple"),
      isItemEnabled({ prop, event, scope }) {
        if (prop("disabled") || event.type !== "ITEM.CLICK") return false;
        const item = getItemEl(scope, event.value);
        return item !== null && !isItemDisabled(item);
      },
      isTypeaheadEnabled: ({ prop }) => prop("typeahead") && !prop("disabled"),
    },

    actions: {
      highlightItem(params) {
        if (params.event.type === "ITEM.CLICK") commitHighlight(params, params.event.value);
      },

      adoptFocus(params) {
        const { event, scope } = params;
        if (event.type !== "ITEM.FOCUS") return;
        params.refs.set("focused", true);
        const item = getItemEl(scope, event.value);
        if (item !== null && isItemDisabled(item)) return;
        commitHighlight(params, event.value);
      },

      clearFocusSource({ context, refs, scope }) {
        context.set("focusSource", null);
        const highlighted = context.get("highlightedValue");
        const row = highlighted === null ? null : getItemEl(scope, highlighted);
        whenFocusLeft(row, () => {
          if (!ownsFocus(scope)) refs.set("focused", false);
        });
      },

      moveHighlight(params) {
        const { context, event, scope } = params;
        if (event.type !== "HIGHLIGHT.MOVE") return;
        const current = context.get("highlightedValue");
        const target = getNextItem(getItemEls(scope), current, event.action, false);
        if (target === null || getItemValue(target) === current) return;
        applyHighlightTarget(params, target, {
          extend: event.extend === true,
          quiet: event.quiet === true,
        });
      },

      pageHighlight(params) {
        const { context, event, scope } = params;
        if (event.type !== "HIGHLIGHT.PAGE") return;
        const items = getItemEls(scope);
        const action = event.delta === 1 ? "next" : "prev";
        const step = Math.max(1, getPageSize(scope) - 1);

        let current = context.get("highlightedValue");
        let target: HTMLElement | null = null;
        for (let count = 0; count < step; count++) {
          const next = getNextItem(items, current, action, false);
          if (next === null) break;
          const value = getItemValue(next);
          if (value === current) break;
          current = value;
          target = next;
        }
        if (target === null) return;
        applyHighlightTarget(params, target, { extend: event.extend === true, quiet: false });
      },

      setHighlight(params) {
        if (params.event.type === "HIGHLIGHT.SET") commitHighlight(params, params.event.value);
      },

      focusHighlighted({ context, scope }) {
        const value = context.get("highlightedValue");
        if (value === null) return;
        const item = getItemEl(scope, value);
        // WebKit does not focus a `div` under a click.
        if (item !== null) revealAndFocus(item);
      },

      applyClick(params) {
        const { computed, event, prop, scope } = params;
        if (event.type !== "ITEM.CLICK") return;
        const options = selectionOptions(params);
        const state = selectionState(params);

        if (computed("multiple") && event.shift) {
          commitSelection(params, extend(state, event.value, orderedEnabled(params), options));
          return;
        }
        if (computed("multiple") && event.toggle) {
          commitSelection(params, toggle(state, event.value, options));
          return;
        }
        commitSelection(params, select(state, event.value, options));
        const item = getItemEl(scope, event.value);
        if (item !== null) toggleBranch(params, item);
        prop("onAction")?.({ value: event.value });
      },

      activateItem(params) {
        const { context, prop, scope } = params;
        const value = context.get("highlightedValue");
        if (value === null) return;
        const item = getItemEl(scope, value);
        if (item === null || isItemDisabled(item)) return;
        commitSelection(params, select(selectionState(params), value, selectionOptions(params)));
        toggleBranch(params, item);
        prop("onAction")?.({ value });
      },

      applyBranchAction(params) {
        const { event } = params;
        if (event.type !== "BRANCH.ACTION") return;
        const step = getBranchStep(params, event.action);
        if (step === null) return;
        if ("target" in step) {
          applyHighlightTarget(params, step.target, {
            extend: event.extend === true,
            quiet: event.quiet === true,
          });
          return;
        }
        setBranches(params, [step.value], step.open);
      },

      expandSiblings(params) {
        const { context, scope } = params;
        const current = context.get("highlightedValue");
        if (current === null) return;
        const items = getItemEls(scope);
        const parents = getParentValues(items);
        const branches = items.filter(
          (item) =>
            item.hasAttribute("aria-expanded") &&
            !isItemDisabled(item) &&
            parents.get(getItemValue(item)) === parents.get(current),
        );
        if (branches.length > 0) setBranches(params, branches.map(getItemValue), true);
      },

      setExpanded({ context, event }) {
        if (event.type === "EXPANDED.SET") context.set("expanded", event.expanded);
      },

      selectItem(params) {
        const { event } = params;
        if (event.type !== "SELECTION.SELECT") return;
        commitSelection(
          params,
          select(selectionState(params), event.value, selectionOptions(params)),
        );
      },

      toggleItem(params) {
        const { context, event, scope } = params;
        if (event.type !== "ITEM.TOGGLE") return;
        const target = event.value ?? context.get("highlightedValue");
        if (target === null) return;
        const item = getItemEl(scope, target);
        if (item !== null && isItemDisabled(item)) return;
        commitSelection(params, toggle(selectionState(params), target, selectionOptions(params)));
      },

      extendToItem(params) {
        const { context, scope } = params;
        const target = context.get("highlightedValue");
        if (target === null) return;
        const item = getItemEl(scope, target);
        if (item !== null && isItemDisabled(item)) return;
        commitSelection(
          params,
          extend(selectionState(params), target, orderedEnabled(params), selectionOptions(params)),
        );
      },

      selectAllItems(params) {
        commitSelection(
          params,
          selectAll(selectionState(params), orderedEnabled(params), selectionOptions(params)),
        );
      },

      clearSelection(params) {
        commitSelection(params, emptySelectionState());
      },

      setValue(params) {
        const { event } = params;
        if (event.type !== "VALUE.SET") return;
        commitSelection(params, { value: event.value, anchor: event.value.at(-1) ?? null });
      },

      typeaheadHighlight(params) {
        const { context, event, refs, scope } = params;
        if (event.type !== "TYPEAHEAD.KEY") return;
        const items = getItemEls(scope);
        const current = context.get("highlightedValue");
        const match = getByTypeahead(refs.get("typeahead"), event.key, {
          items,
          itemToString: getItemLabel,
          isItemDisabled,
          activeIndex: items.findIndex((item) => getItemValue(item) === current),
        });
        if (match === null) return;
        applyHighlightTarget(params, match, { extend: false, quiet: false });
      },

      syncItems(params) {
        const { context, refs, scope } = params;
        if (getContentEl(scope) === null) return;

        const items = getItemEls(scope);
        const values = items.map(getItemValue);
        const isDisabled = (index: number): boolean => {
          const item = items[index];
          return item !== undefined && isItemDisabled(item);
        };

        context.set("itemCount", values.length);
        context.set("hasLabel", hasLabel(scope));

        const previous = refs.get("orderedValues");
        let highlighted = context.get("highlightedValue");
        if (
          highlighted !== null &&
          !values.includes(highlighted) &&
          previous.includes(highlighted)
        ) {
          const ancestor = getCollapsedInto(params, highlighted, values);
          if (ancestor !== null) {
            highlighted = ancestor;
          } else {
            const from = Math.min(previous.indexOf(highlighted), values.length - 1);
            const rescued =
              values.length === 0
                ? -1
                : isDisabled(from)
                  ? getRemovalIndex(from, { count: values.length, isDisabled })
                  : from;
            highlighted = rescued === -1 ? null : (values[rescued] ?? null);
          }
          // Before `commitHighlight`, which re-enters this action through the watch.
          refs.set("orderedValues", values);
          commitHighlight(params, highlighted);

          const active = scope.getActiveElement();
          const lost =
            active === null || active === scope.getDoc().body || active === getContentEl(scope);
          if (lost && refs.get("focused") && highlighted !== null) {
            const item = getItemEl(scope, highlighted);
            if (item !== null) revealAndFocus(item);
          }
        }

        const value = context.get("value");
        let stop: string | null = null;
        for (let index = 0; index < values.length; index++) {
          const candidate = values[index];
          if (candidate === undefined || isDisabled(index)) continue;
          if (value.includes(candidate)) {
            stop = candidate;
            break;
          }
        }
        if (stop === null && highlighted !== null) {
          const index = values.indexOf(highlighted);
          if (index !== -1 && !isDisabled(index)) stop = highlighted;
        }
        if (stop === null) {
          const first = getInitialIndex({ count: values.length, isDisabled });
          stop = first === -1 ? null : (values[first] ?? null);
        }
        context.set("tabbableValue", stop);

        refs.set("orderedValues", values);
        refs.set("parents", getParentValues(items));
      },
    },

    effects: {
      trackModality({ scope }) {
        if (scope.getRootNode() === null) return;
        return trackInputModality(scope.getDoc());
      },

      trackItems({ scope, send }) {
        send({ type: "ITEMS.SYNC" });
        return observeChildren(getContentEl(scope), () => send({ type: "ITEMS.SYNC" }));
      },

      trackScrollEdges({ scope }) {
        return trackEdges(getContentEl(scope));
      },

      trackNotes({ scope }) {
        if (getContentEl(scope) === null) return;
        // Created ahead of the first message: a region filled as it appears is silent.
        const announcer = getLiveAnnouncer(scope.getDoc());
        return observeNotes(scope, (text) => {
          if (ownsFocus(scope)) announcer.announce(text);
        });
      },

      captureIntents(params) {
        const { prop, computed, context, scope, send } = params;
        const host = prop("intents");
        if (host === null || host === undefined) return;

        return host.pushScope(
          (event) => {
            if (prop("disabled") || !ownsFocus(scope)) return false;

            if (event.intent === "secondary") {
              if (!computed("multiple")) return false;
              if (scope.getActiveElement()?.getAttribute("aria-disabled") === "true") return false;
              send({ type: "ITEM.TOGGLE" });
              return true;
            }

            if (event.intent === "pageUp" || event.intent === "pageDown") {
              send({ type: "HIGHLIGHT.PAGE", delta: event.intent === "pageDown" ? 1 : -1 });
              return true;
            }

            const dir = resolveDir(prop("dir"), getContentEl(scope));
            const branch = getTreeIntentAction(event.intent, dir);
            if (branch !== null) {
              // Declined with nothing to do, so the spatial engine can leave the tree.
              if (getBranchStep(params, branch) === null) return false;
              send({ type: "BRANCH.ACTION", action: branch });
              return true;
            }

            const action = getRovingIntentAction(event.intent, { orientation: "vertical" });
            if (action === null) return false;

            if (action === "next" || action === "prev") {
              const current = context.get("highlightedValue");
              const target = getNextItem(getItemEls(scope), current, action, false);
              if (target === null || getItemValue(target) === current) return false;
            }

            send({ type: "HIGHLIGHT.MOVE", action });
            return true;
          },
          { within: () => getContentEl(scope) },
        );
      },
    },
  },
});
