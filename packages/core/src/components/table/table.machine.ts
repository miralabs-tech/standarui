import { getLiveAnnouncer } from "../../a11y/live-announcer";
import {
  clearSelection as emptySelectionState,
  extend,
  type SelectionOptions,
  type SelectionState,
  select,
  selectAll,
  toggle,
} from "../../collection/selection";
import { getTreeIntentAction, type TreeAction, type TreeRow } from "../../collection/tree";
import { observeChildren } from "../../dom/observers";
import { resolveDir } from "../../dom/text-dir";
import { getRovingIntentAction } from "../../focus/roving-focus";
import { createTypeaheadState, getByTypeahead } from "../../interaction/typeahead";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { focusElement, getInputModality, getTabbables, trackInputModality } from "../../nav";
import {
  getBodyEl,
  getColumnLabel,
  getPageSize,
  getRowEl,
  ownsFocus,
  setControlsTabbable,
} from "./table.dom";
import {
  getEnabledValues,
  getFirstChild,
  getParentRow,
  getRescueRow,
  getRow,
  getTableView,
  getTabStop,
  isRowDisabled,
  moveRow,
} from "./table.rows";
import type {
  TableItem,
  TableSchema,
  TableSortDirection,
  TableSortTextDetails,
} from "./table.types";

type Params = MachineParams<TableSchema>;

const NO_ITEMS: readonly TableItem[] = [];

function getDefaultSortText(details: TableSortTextDetails | null): string {
  return details === null ? "Not sorted" : `Sorted by ${details.label}, ${details.direction}`;
}

const sameSet = (a: readonly string[], b: readonly string[]): boolean => {
  if (a.length !== b.length) return false;
  const known = new Set(b);
  return a.every((entry) => known.has(entry));
};

function selectionOptions({ prop }: Params): SelectionOptions {
  return { mode: prop("selectionMode") };
}

function selectionState({ context, refs }: Params): SelectionState {
  return { value: context.get("value"), anchor: refs.get("anchor") };
}

function commitSelection({ context, refs }: Params, next: SelectionState): void {
  context.set("value", next.value);
  refs.set("anchor", next.anchor);
}

/** Without an anchor yet, the range starts at `from`. */
function extendTo(params: Params, value: string, from = value): void {
  const { value: selected, anchor } = selectionState(params);
  commitSelection(
    params,
    extend(
      { value: selected, anchor: anchor ?? from },
      value,
      getEnabledValues(params.computed("view")),
      selectionOptions(params),
    ),
  );
}

function commitHighlight({ context, scope }: Params, value: string | null): void {
  context.set(
    "focusSource",
    value === null || scope.getRootNode() === null ? null : getInputModality(scope.getDoc()),
  );
  context.set("highlightedValue", value);
}

/** A row out of view may not be rendered yet: `settleFocus` lands on it once it is. */
function focusRow({ refs, scope }: Params, value: string): void {
  const row = getRowEl(scope, value);
  refs.set("pendingFocus", row === null ? value : null);
  if (row !== null) focusElement(row, { preventScroll: false });
}

function moveTo(
  params: Params,
  row: TreeRow<TableItem>,
  options: { readonly extend?: boolean | undefined; readonly quiet?: boolean | undefined } = {},
): void {
  const from = params.context.get("highlightedValue") ?? row.value;
  commitHighlight(params, row.value);
  focusRow(params, row.value);

  if (options.extend === true && params.prop("selectionMode") === "multiple") {
    extendTo(params, row.value, from);
    return;
  }
  if (options.quiet === true || !params.computed("followFocus")) return;
  commitSelection(params, select(selectionState(params), row.value, selectionOptions(params)));
}

function setBranch({ context }: Params, value: string, open: boolean): void {
  const rest = context.get("expanded").filter((entry) => entry !== value);
  context.set("expanded", open ? [...rest, value] : rest);
}

function activate(params: Params, value: string): void {
  const { computed, prop } = params;
  const row = getRow(computed("view"), value);
  if (row === null || isRowDisabled(row)) return;
  const onAction = prop("onAction");
  if (onAction !== undefined) onAction({ value });
  else if (row.expanded !== undefined) setBranch(params, value, !row.expanded);
}

type RowStep =
  | { readonly open: boolean }
  | { readonly row: TreeRow<TableItem> }
  | { readonly element: HTMLElement };

/** What the left and right arrows would do from where the focus is; `null` for nothing. */
function getRowStep(params: Params, action: TreeAction): RowStep | null {
  const { computed, context, scope } = params;
  const view = computed("view");
  const row = getRow(view, context.get("highlightedValue"));
  const element = row === null ? null : getRowEl(scope, row.value);
  if (row === null || element === null) return null;

  const controls = getTabbables(element);
  const active = scope.getActiveElement();
  if (active !== element && element.contains(active)) {
    const index = controls.indexOf(active as HTMLElement);
    if (action === "collapse") return { element: controls[index - 1] ?? element };
    const next = controls[index + 1];
    return next === undefined ? null : { element: next };
  }

  if (action === "expand") {
    if (row.expanded === false) return { open: true };
    if (controls[0] !== undefined) return { element: controls[0] };
    const child = row.expanded === true ? getFirstChild(view, row) : null;
    return child === null ? null : { row: child };
  }
  if (row.expanded === true) return { open: false };
  const parent = getParentRow(view, row);
  return parent === null ? null : { row: parent };
}

const opposite = (direction: TableSortDirection): TableSortDirection =>
  direction === "ascending" ? "descending" : "ascending";

export const machine: Machine<TableSchema> = createMachine<TableSchema>({
  props({ props }) {
    return {
      items: NO_ITEMS,
      selectionMode: "none",
      selectOnClick: true,
      typeahead: true,
      disabled: false,
      sortClearable: false,
      getSortText: getDefaultSortText,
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
        debugLabel: "table value",
      })),
      expanded: bindable<readonly string[]>(() => ({
        defaultValue: prop("defaultExpanded") ?? [],
        value: prop("expanded"),
        isEqual: sameSet,
        onChange: (expanded) => prop("onExpandedChange")?.({ expanded }),
        debugLabel: "table expanded",
      })),
      sort: bindable<TableSchema["context"]["sort"]>(() => ({
        defaultValue: prop("defaultSort") ?? null,
        value: prop("sort"),
        isEqual: (a, b) => a?.column === b?.column && a?.direction === b?.direction,
        onChange: (sort) => prop("onSortChange")?.({ sort }),
        debugLabel: "table sort",
      })),
      highlightedValue: bindable<string | null>(() => ({
        defaultValue: null,
        onChange: (value) => prop("onHighlightChange")?.({ value }),
        debugLabel: "table highlightedValue",
      })),
      focusSource: bindable<TableSchema["context"]["focusSource"]>(() => ({ defaultValue: null })),
    };
  },

  refs({ prop, context }) {
    return {
      anchor: null,
      typeahead: createTypeaheadState(),
      view: getTableView(prop("items"), context.get("expanded")),
      focused: false,
      pendingFocus: null,
      controls: new WeakMap<Element, string | null>(),
    };
  },

  computed: {
    view: ({ prop, context }) => getTableView(prop("items"), context.get("expanded")),
    tabStop: ({ computed, context, prop }) =>
      prop("disabled")
        ? null
        : getTabStop(
            computed("view"),
            context.get("highlightedValue"),
            new Set(context.get("value")),
          ),
    clickSelects: ({ prop }) => prop("selectionMode") !== "none" && prop("selectOnClick"),
    followFocus: ({ prop, computed }) =>
      prop("selectionMode") !== "none" &&
      (prop("selectOnHighlight") ??
        (prop("selectionMode") === "single" && computed("clickSelects"))),
  },

  initialState() {
    return "idle";
  },

  effects: ["trackModality", "prepareAnnouncer", "trackRows", "captureIntents"],

  watch({ computed, context, track, action }) {
    track(
      () => [computed("view")],
      () => action(["followRows"]),
    );
    track(
      () => [computed("tabStop")],
      () => action(["syncControls"]),
    );
    track(
      () => [context.get("sort")?.column, context.get("sort")?.direction],
      () => action(["announceSort"]),
    );
  },

  on: {
    "ROW.CLICK": { guard: "isInteractive", actions: ["clickRow"] },
    "ROW.DOUBLE_CLICK": { guard: "isInteractive", actions: ["openRow"] },
    "ROW.ACTIVATE": { guard: "isInteractive", actions: ["activateRow"] },
    "ROW.FOCUS": { actions: ["adoptFocus"] },
    "ROW.TOGGLE": { guard: "isSelectable", actions: ["toggleRow"] },
    "BODY.BLUR": { actions: ["releaseFocus"] },
    "HIGHLIGHT.MOVE": { guard: "isInteractive", actions: ["moveHighlight"] },
    "HIGHLIGHT.PAGE": { guard: "isInteractive", actions: ["pageHighlight"] },
    "HIGHLIGHT.SET": { actions: ["setHighlight"] },
    "BRANCH.ACTION": { guard: "isInteractive", actions: ["applyBranchAction"] },
    "BRANCH.TOGGLE": { guard: "isInteractive", actions: ["toggleBranch"] },
    "EXPANDED.SET": { actions: ["setExpanded"] },
    "SELECTION.EXTEND": { guard: "isSelectable", actions: ["extendToRow"] },
    "SELECTION.ALL": { guard: "isMultiple", actions: ["selectAllRows"] },
    "SELECTION.CLEAR": { actions: ["clearSelection"] },
    "VALUE.SET": { actions: ["setValue"] },
    "SORT.PRESS": { guard: "isInteractive", actions: ["pressSort"] },
    "SORT.SET": { actions: ["setSort"] },
    "TYPEAHEAD.KEY": { guard: "isTypeaheadEnabled", actions: ["typeaheadHighlight"] },
    "ROWS.SYNC": { actions: ["settleFocus", "syncControls"] },
  },

  states: {
    idle: {},
  },

  implementations: {
    guards: {
      isInteractive: ({ prop }) => !prop("disabled"),
      isSelectable: ({ prop }) => !prop("disabled") && prop("selectionMode") !== "none",
      isMultiple: ({ prop }) => !prop("disabled") && prop("selectionMode") === "multiple",
      isTypeaheadEnabled: ({ prop }) => prop("typeahead") && !prop("disabled"),
    },

    actions: {
      clickRow(params) {
        const { computed, event, prop } = params;
        if (event.type !== "ROW.CLICK") return;
        const { value, shift, toggle: toggles } = event;
        const row = getRow(computed("view"), value);
        if (row === null || isRowDisabled(row)) return;

        // Before the selection and `onAction`, which may send the focus elsewhere. WebKit
        // does not focus a row under a click.
        commitHighlight(params, value);
        focusRow(params, value);

        const options = selectionOptions(params);
        if (prop("selectionMode") === "multiple" && shift) {
          extendTo(params, value);
        } else if (prop("selectionMode") === "multiple" && toggles) {
          commitSelection(params, toggle(selectionState(params), value, options));
        } else if (computed("clickSelects")) {
          commitSelection(params, select(selectionState(params), value, options));
        } else {
          activate(params, value);
        }
      },

      openRow(params) {
        const { computed, event } = params;
        if (event.type === "ROW.DOUBLE_CLICK" && computed("clickSelects")) {
          activate(params, event.value);
        }
      },

      activateRow(params) {
        const value = params.context.get("highlightedValue");
        if (value !== null) activate(params, value);
      },

      adoptFocus(params) {
        const { computed, context, event, refs } = params;
        if (event.type !== "ROW.FOCUS") return;
        refs.set("focused", true);
        const { value, inside } = event;
        const row = getRow(computed("view"), value);
        if (row === null || isRowDisabled(row)) return;
        commitHighlight(params, value);
        if (inside) context.set("focusSource", null);
      },

      releaseFocus({ context, refs }) {
        refs.set("focused", false);
        refs.set("pendingFocus", null);
        context.set("focusSource", null);
      },

      moveHighlight(params) {
        const { computed, context, event } = params;
        if (event.type !== "HIGHLIGHT.MOVE") return;
        const { action, extend: extends_, quiet } = event;
        const row = moveRow(computed("view"), context.get("highlightedValue"), action);
        if (row !== null) moveTo(params, row, { extend: extends_, quiet });
      },

      pageHighlight(params) {
        const { computed, context, event, scope } = params;
        if (event.type !== "HIGHLIGHT.PAGE") return;
        const row = moveRow(
          computed("view"),
          context.get("highlightedValue"),
          event.delta === 1 ? "next" : "prev",
          getPageSize(scope),
        );
        if (row !== null) moveTo(params, row, { extend: event.extend });
      },

      setHighlight(params) {
        if (params.event.type === "HIGHLIGHT.SET") commitHighlight(params, params.event.value);
      },

      applyBranchAction(params) {
        const { context, event } = params;
        if (event.type !== "BRANCH.ACTION") return;
        const step = getRowStep(params, event.action);
        const value = context.get("highlightedValue");
        if (step === null || value === null) return;
        if ("open" in step) setBranch(params, value, step.open);
        else if ("row" in step) moveTo(params, step.row);
        else focusElement(step.element, { preventScroll: false });
      },

      toggleBranch(params) {
        const { computed, event } = params;
        if (event.type !== "BRANCH.TOGGLE") return;
        const row = getRow(computed("view"), event.value);
        if (row?.expanded !== undefined) setBranch(params, row.value, !row.expanded);
      },

      setExpanded({ context, event }) {
        if (event.type === "EXPANDED.SET") context.set("expanded", event.expanded);
      },

      toggleRow(params) {
        const { computed, context, event } = params;
        if (event.type !== "ROW.TOGGLE") return;
        const row = getRow(computed("view"), event.value ?? context.get("highlightedValue"));
        if (row === null || isRowDisabled(row)) return;
        commitSelection(
          params,
          toggle(selectionState(params), row.value, selectionOptions(params)),
        );
      },

      extendToRow(params) {
        const row = getRow(params.computed("view"), params.context.get("highlightedValue"));
        if (row !== null && !isRowDisabled(row)) extendTo(params, row.value);
      },

      selectAllRows(params) {
        commitSelection(
          params,
          selectAll(
            selectionState(params),
            getEnabledValues(params.computed("view")),
            selectionOptions(params),
          ),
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

      pressSort({ context, event, prop }) {
        if (event.type !== "SORT.PRESS") return;
        const { column, first } = event;
        const current = context.get("sort");
        if (current?.column !== column) context.set("sort", { column, direction: first });
        else if (current.direction === first) {
          context.set("sort", { column, direction: opposite(first) });
        } else context.set("sort", prop("sortClearable") ? null : { column, direction: first });
      },

      setSort({ context, event }) {
        if (event.type === "SORT.SET") context.set("sort", event.sort);
      },

      announceSort({ context, prop, scope }) {
        if (scope.getRootNode() === null) return;
        const sort = context.get("sort");
        getLiveAnnouncer(scope.getDoc()).announce(
          prop("getSortText")(
            sort === null
              ? null
              : { label: getColumnLabel(scope, sort.column), direction: sort.direction },
          ),
        );
      },

      typeaheadHighlight(params) {
        const { computed, context, event, refs } = params;
        if (event.type !== "TYPEAHEAD.KEY") return;
        const view = computed("view");
        const highlighted = context.get("highlightedValue");
        const match = getByTypeahead(refs.get("typeahead"), event.key, {
          items: view.rows,
          itemToString: (row) => row.node.label,
          isItemDisabled: isRowDisabled,
          activeIndex: highlighted === null ? -1 : (view.indexes.get(highlighted) ?? -1),
        });
        if (match !== null) moveTo(params, match);
      },

      followRows(params) {
        const { computed, context, refs } = params;
        const previous = refs.get("view");
        const view = computed("view");
        refs.set("view", view);
        const highlighted = context.get("highlightedValue");
        if (highlighted === null || view.indexes.has(highlighted)) return;
        if (!previous.indexes.has(highlighted)) return;

        const rescue = getRescueRow(previous, view, highlighted)?.value ?? null;
        commitHighlight(params, rescue);
        if (rescue !== null && refs.get("focused")) focusRow(params, rescue);
      },

      settleFocus(params) {
        const pending = params.refs.get("pendingFocus");
        if (pending !== null) focusRow(params, pending);
      },

      syncControls({ computed, refs, scope }) {
        setControlsTabbable(scope, computed("tabStop"), refs.get("controls"));
      },
    },

    effects: {
      trackModality({ scope }) {
        if (scope.getRootNode() === null) return;
        return trackInputModality(scope.getDoc());
      },

      prepareAnnouncer({ scope }) {
        // Created ahead of the first message: a region filled as it appears is silent.
        if (scope.getRootNode() !== null) getLiveAnnouncer(scope.getDoc());
      },

      trackRows({ scope, send }) {
        send({ type: "ROWS.SYNC" });
        return observeChildren(getBodyEl(scope), () => send({ type: "ROWS.SYNC" }));
      },

      captureIntents(params) {
        const { prop, computed, context, scope, send } = params;
        const host = prop("intents");
        if (host === null || host === undefined) return;

        return host.pushScope(
          (event) => {
            const { intent } = event;
            if (prop("disabled") || !ownsFocus(scope)) return false;

            const dir = resolveDir(prop("dir"), getBodyEl(scope));
            const branch = getTreeIntentAction(intent, dir);
            const action = getRovingIntentAction(intent, { orientation: "vertical" });
            const page = intent === "pageUp" || intent === "pageDown";
            if (event.source === "keyboard") {
              // The body's own keydown has the modifiers, and a control inside a row goes first.
              const own = branch !== null || action !== null || page || intent === "select";
              return own ? "native" : false;
            }

            const highlighted = context.get("highlightedValue");
            const onRow =
              highlighted !== null && scope.getActiveElement() === getRowEl(scope, highlighted);

            if (intent === "select") {
              if (!onRow) return false;
              if (!event.repeat) send({ type: "ROW.ACTIVATE" });
              return true;
            }
            if (intent === "secondary") {
              if (prop("selectionMode") === "none") return false;
              if (scope.getActiveElement()?.getAttribute("aria-disabled") === "true") return false;
              if (!event.repeat) send({ type: "ROW.TOGGLE" });
              return true;
            }
            if (page) {
              send({ type: "HIGHLIGHT.PAGE", delta: intent === "pageDown" ? 1 : -1 });
              return true;
            }
            if (branch !== null) {
              // Declined with nothing to do, so the spatial engine can leave the table.
              if (getRowStep(params, branch) === null) return false;
              send({ type: "BRANCH.ACTION", action: branch });
              return true;
            }
            if (action === null) return false;
            if (moveRow(computed("view"), highlighted, action) === null) return false;
            send({ type: "HIGHLIGHT.MOVE", action });
            return true;
          },
          { within: () => getBodyEl(scope) },
        );
      },
    },
  },
});
