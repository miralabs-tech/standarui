import { mergeProps, type Service, type TreeRow } from "@standarui/core";
import * as table from "@standarui/core/table";
import { Fragment, type ReactNode, useMemo, useRef } from "react";
import { composeRefs } from "../../compose-refs";
import { createPart, type PartProps } from "../../create-part";
import { useIntentScopeHost } from "../../nav";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";
import { useVirtualizer, type VirtualizerItemProps } from "../../use-virtualizer";
import {
  CheckboxControl,
  CheckboxHiddenInput,
  CheckboxIndicator,
  CheckboxRoot,
  type CheckboxRootProps,
} from "../checkbox/checkbox";

export type TableApi = table.TableApi<ReactPropTypes>;

export interface UseTableProps extends table.TableMachineProps, MachineRuntimeProps {}

const TableContext = createPartContext<TableApi>("Table");
const TableColumnContext = createPartContext<table.TableColumnProps>("TableColumnHeader");
const TableRowContext = createPartContext<table.TableRowProps>("TableRow");
const TableWindowContext = createPartContext<VirtualizerItemProps>("TableBody");

function useTableService(props: UseTableProps): Service<table.TableSchema> {
  const host = useIntentScopeHost();

  return useMachine(table.machine, {
    ...props,
    // `??` would override an explicit `null`, which opts out of the gamepad.
    intents: props.intents === undefined ? host : props.intents,
  });
}

export function useTable(props: UseTableProps): TableApi {
  return table.connect(useTableService(props), normalizeProps);
}

export function useTableContext(): TableApi {
  return TableContext.usePart("TableContext");
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "items",
  "label",
  "labelledBy",
  "selectionMode",
  "selectOnClick",
  "selectOnHighlight",
  "typeahead",
  "disabled",
  "intents",
  "value",
  "defaultValue",
  "onValueChange",
  "expanded",
  "defaultExpanded",
  "onExpandedChange",
  "sort",
  "defaultSort",
  "onSortChange",
  "sortClearable",
  "getSortText",
  "onHighlightChange",
  "onAction",
] as const;

export interface TableRootProps extends UseTableProps, PartProps<"div", UseTableProps> {}

/** The scroll container of the table. */
export function TableRoot(props: TableRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useTable(machineProps);

  return (
    <TableContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </TableContext.Provider>
  );
}

export const TableGrid: (props: PartProps<"table">) => ReactNode = createPart(TableContext, {
  name: "TableGrid",
  element: "table",
  props: (api) => api.getGridProps(),
});

export const TableHeader: (props: PartProps<"thead">) => ReactNode = createPart(TableContext, {
  name: "TableHeader",
  element: "thead",
  props: (api) => api.getHeaderProps(),
});

export const TableHeaderRow: (props: PartProps<"tr">) => ReactNode = createPart(TableContext, {
  name: "TableHeaderRow",
  element: "tr",
  props: (api) => api.getHeaderRowProps(),
});

export interface TableColumnHeaderProps
  extends table.TableColumnProps,
    PartProps<"th", table.TableColumnProps> {}

export function TableColumnHeader(props: TableColumnHeaderProps): ReactNode {
  const [column, rest] = splitProps(props, ["column", "sortable", "sortFirst"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = TableContext.usePart("TableColumnHeader");

  return (
    <TableColumnContext.Provider value={column}>
      {useRender({
        render,
        asChild,
        element: "th",
        props: api.getColumnHeaderProps(column),
        elementProps: { scope: "col", ...elementProps },
        children,
      })}
    </TableColumnContext.Provider>
  );
}

export function TableSortTrigger(props: PartProps<"button">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = TableContext.usePart("TableSortTrigger");
  const column = TableColumnContext.usePart("TableSortTrigger");

  return useRender({
    render,
    asChild,
    element: "button",
    props: api.getSortTriggerProps(column),
    elementProps,
    children,
  });
}

export function TableSortIndicator(props: PartProps<"span">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = TableContext.usePart("TableSortIndicator");
  const column = TableColumnContext.usePart("TableSortIndicator");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getSortIndicatorProps(column),
    elementProps,
    children,
  });
}

type TableNode<Item> = table.TableItem & { readonly children?: readonly Item[] | undefined };

export interface TableBodyProps<Item extends TableNode<Item> = table.TableItem>
  extends Omit<PartProps<"tbody">, "children"> {
  /** Called for each row on show; `row.node` is the item. */
  readonly children: (row: TreeRow<Item>) => ReactNode;
  /**
   * Renders only the rows in view, for a long table. The expected height of a row, in
   * pixels. Its stylesheet positions the rows: see `useVirtualizer`.
   */
  readonly estimateRowSize?: number | undefined;
}

export function TableBody<Item extends TableNode<Item> = table.TableItem>(
  props: TableBodyProps<Item>,
): ReactNode {
  const { estimateRowSize, ...rest } = props;

  return estimateRowSize === undefined ? (
    <TableFullBody<Item> {...rest} />
  ) : (
    <TableWindowedBody<Item> {...rest} estimateRowSize={estimateRowSize} />
  );
}

function TableFullBody<Item extends TableNode<Item>>(props: TableBodyProps<Item>): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = TableContext.usePart("TableBody");
  const rows = api.rows as readonly TreeRow<Item>[];

  return useRender({
    render,
    asChild,
    element: "tbody",
    props: api.getBodyProps(),
    elementProps,
    children: rows.map((row) => <Fragment key={row.value}>{children(row)}</Fragment>),
  });
}

function TableWindowedBody<Item extends TableNode<Item>>(
  props: TableBodyProps<Item> & { readonly estimateRowSize: number },
): ReactNode {
  const { render, asChild, children, estimateRowSize, ...elementProps } = props;
  const api = TableContext.usePart("TableBody");
  const rows = api.rows as readonly TreeRow<Item>[];

  const body = useRef<HTMLElement | null>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    // Never unmounted, or Tab could not come back; the focus scrolls to it.
    pinnedIndex: rows.findIndex((row) => row.value === api.tabStop),
    estimateSize: () => estimateRowSize,
    getItemKey: (index) => rows[index]?.value ?? index,
    getScrollElement: () => body.current?.closest<HTMLElement>(table.parts.root.selector) ?? null,
  });
  const { ref: containerRef, ...containerProps } = virtualizer.getContainerProps();
  const ref = useMemo(() => composeRefs(containerRef, body), [containerRef]);

  return useRender({
    render,
    asChild,
    element: "tbody",
    props: { ...api.getBodyProps(), ...containerProps, ref },
    elementProps,
    children: virtualizer.items.map(({ index, key }) => {
      const row = rows[index];
      return row === undefined ? null : (
        <TableWindowContext.Provider key={key} value={virtualizer.getItemProps(index)}>
          {children(row)}
        </TableWindowContext.Provider>
      );
    }),
  });
}

export interface TableRowProps extends table.TableRowProps, PartProps<"tr", table.TableRowProps> {}

export function TableRow(props: TableRowProps): ReactNode {
  const [row, rest] = splitProps(props, ["value"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = TableContext.usePart("TableRow");
  const placed = TableWindowContext.useOptional();

  return (
    <TableRowContext.Provider value={row}>
      {useRender({
        render,
        asChild,
        element: "tr",
        props: mergeProps(
          api.getRowProps(row) as Record<string, unknown>,
          placed as Record<string, unknown> | null,
        ),
        elementProps,
        children,
      })}
    </TableRowContext.Provider>
  );
}

export interface TableCellProps
  extends table.TableCellProps,
    PartProps<"td", table.TableCellProps> {}

export function TableCell(props: TableCellProps): ReactNode {
  const [cell, rest] = splitProps(props, ["column", "header"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = TableContext.usePart("TableCell");
  const header = cell.header === true;

  return useRender({
    render,
    asChild,
    element: header ? "th" : "td",
    props: api.getCellProps(cell),
    elementProps: header ? { scope: "row", ...elementProps } : elementProps,
    children,
  });
}

export function TableExpandTrigger(props: PartProps<"button">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = TableContext.usePart("TableExpandTrigger");
  const row = TableRowContext.usePart("TableExpandTrigger");

  return useRender({
    render,
    asChild,
    element: "button",
    props: api.getExpandTriggerProps(row),
    elementProps,
    children,
  });
}

type TableCheckboxProps = Omit<
  CheckboxRootProps,
  "checked" | "defaultChecked" | "onCheckedChange" | "children"
>;

/** Selects its row. Left out of the tab order: Space does the same from the row. */
export function TableRowCheckbox(props: TableCheckboxProps): ReactNode {
  const api = TableContext.usePart("TableRowCheckbox");
  const { value } = TableRowContext.usePart("TableRowCheckbox");

  return (
    <CheckboxRoot
      {...(api.getRowCheckboxProps() as object)}
      disabled={api.isRowDisabled(value)}
      {...props}
      checked={api.isSelected(value)}
      onCheckedChange={() => api.toggle(value)}
    >
      <CheckboxHiddenInput aria-label={api.getRowLabel(value)} tabIndex={-1} />
      <CheckboxControl>
        <CheckboxIndicator />
      </CheckboxControl>
    </CheckboxRoot>
  );
}

export interface TableAllCheckboxProps extends TableCheckboxProps {
  /** The accessible name. */
  readonly label: string;
}

/** Selects every row on show, or none. */
export function TableAllCheckbox(props: TableAllCheckboxProps): ReactNode {
  const { label, ...rest } = props;
  const api = TableContext.usePart("TableAllCheckbox");
  const { selectionState } = api;

  return (
    <CheckboxRoot
      {...(api.getAllCheckboxProps() as object)}
      disabled={api.disabled}
      {...rest}
      checked={selectionState === "some" ? "indeterminate" : selectionState === "all"}
      onCheckedChange={() => api.toggleAll()}
    >
      <CheckboxHiddenInput aria-label={label} />
      <CheckboxControl>
        <CheckboxIndicator />
      </CheckboxControl>
    </CheckboxRoot>
  );
}
