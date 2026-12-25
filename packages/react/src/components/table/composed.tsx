import type { TableItem, TableSortDirection } from "@standarui/core/table";
import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import {
  TableAllCheckbox,
  TableBody,
  TableCell,
  TableColumnHeader,
  TableExpandTrigger,
  TableGrid,
  TableHeader,
  TableHeaderRow,
  TableRoot,
  TableRow,
  TableRowCheckbox,
  TableSortIndicator,
  TableSortTrigger,
  type UseTableProps,
} from "./table";

export interface TableColumn<Item> {
  readonly value: string;
  /** The text of the header. */
  readonly label: string;
  /** Shown in place of `label`, which still names the column. */
  readonly header?: ReactNode;
  readonly sortable?: boolean | undefined;
  /** The direction of the first press. Default `"ascending"`. */
  readonly sortFirst?: TableSortDirection | undefined;
  readonly cell: (item: Item) => ReactNode;
}

type Row<Element extends keyof React.JSX.IntrinsicElements> = Omit<
  PartProps<Element>,
  "id" | "ref" | "aria-labelledby" | "aria-describedby"
>;

export interface TableParts {
  readonly grid?: PartProps<"table"> | undefined;
  readonly header?: PartProps<"thead"> | undefined;
  readonly headerRow?: PartProps<"tr"> | undefined;
  readonly columnHeader?: Row<"th"> | undefined;
  readonly sortTrigger?: Row<"button"> | undefined;
  readonly sortIndicator?: Row<"span"> | undefined;
  readonly body?: Omit<PartProps<"tbody">, "children"> | undefined;
  readonly row?: Row<"tr"> | undefined;
  readonly cell?: Row<"td"> | undefined;
  readonly expandTrigger?: Row<"button"> | undefined;
}

type TableNode<Item> = TableItem & { readonly children?: readonly Item[] | undefined };

export interface TableComposedProps<Item extends TableNode<Item>>
  extends Omit<UseTableProps, "items">,
    Omit<PartProps<"div", UseTableProps>, "children"> {
  readonly items: readonly Item[];
  /** The first one names the row and carries its expand button. */
  readonly columns: readonly TableColumn<Item>[];
  /**
   * Renders only the rows in view, for a long table. The expected height of a row, in
   * pixels. Its stylesheet positions the rows: see `useVirtualizer`.
   */
  readonly estimateRowSize?: number | undefined;
  /** Adds a checkbox to each row, for `selectionMode="multiple"`, and names the one that selects every row. */
  readonly selectAllLabel?: string | undefined;
  readonly parts?: TableParts | undefined;
}

export function Table<Item extends TableNode<Item>>(props: TableComposedProps<Item>): ReactNode {
  const { columns, estimateRowSize, selectAllLabel, parts, ...root } = props;
  const nested = root.items.some((item) => item.children !== undefined);

  return (
    <TableRoot {...root}>
      <TableGrid {...parts?.grid}>
        <TableHeader {...parts?.header}>
          <TableHeaderRow {...parts?.headerRow}>
            {selectAllLabel === undefined ? null : (
              <TableColumnHeader {...parts?.columnHeader} column="select">
                <TableAllCheckbox label={selectAllLabel} />
              </TableColumnHeader>
            )}
            {columns.map((column) => {
              const content = column.header === undefined ? column.label : column.header;
              const name = column.header === undefined ? {} : { "aria-label": column.label };

              return (
                <TableColumnHeader
                  key={column.value}
                  {...parts?.columnHeader}
                  {...(column.sortable === true ? {} : name)}
                  column={column.value}
                  sortable={column.sortable}
                  sortFirst={column.sortFirst}
                >
                  {column.sortable === true ? (
                    <TableSortTrigger {...parts?.sortTrigger} {...name}>
                      {content}
                      <TableSortIndicator {...parts?.sortIndicator} />
                    </TableSortTrigger>
                  ) : (
                    content
                  )}
                </TableColumnHeader>
              );
            })}
          </TableHeaderRow>
        </TableHeader>
        <TableBody<Item> {...parts?.body} estimateRowSize={estimateRowSize}>
          {(row) => (
            <TableRow {...parts?.row} value={row.value}>
              {selectAllLabel === undefined ? null : (
                <TableCell {...parts?.cell} column="select">
                  <TableRowCheckbox />
                </TableCell>
              )}
              {columns.map((column, index) => (
                <TableCell
                  key={column.value}
                  {...parts?.cell}
                  column={column.value}
                  header={index === 0}
                >
                  {index === 0 && nested ? <TableExpandTrigger {...parts?.expandTrigger} /> : null}
                  {column.cell(row.node)}
                </TableCell>
              ))}
            </TableRow>
          )}
        </TableBody>
      </TableGrid>
    </TableRoot>
  );
}
