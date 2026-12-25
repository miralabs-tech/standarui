import { Table, type TableColumn } from "../../../src/components/table/composed";
import {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableExpandTrigger,
  TableGrid,
  TableHeader,
  TableHeaderRow,
  TableRoot,
  TableRow,
  TableSortIndicator,
  TableSortTrigger,
} from "../../../src/components/table/table";
import type { ParityCase } from "../../composed.harness";

interface Entry {
  readonly value: string;
  readonly label: string;
  readonly size: string;
  readonly children?: readonly Entry[] | undefined;
}

const COLUMNS: readonly TableColumn<Entry>[] = [
  { value: "name", label: "Name", sortable: true, cell: (item) => item.label },
  { value: "size", label: "Size", header: "kB", cell: (item) => item.size },
];

const FLAT: readonly Entry[] = [
  { value: "readme", label: "README.md", size: "2" },
  { value: "license", label: "LICENSE", size: "1" },
];

const NESTED: readonly Entry[] = [
  {
    value: "src",
    label: "src",
    size: "9",
    children: [{ value: "main", label: "main.ts", size: "9" }],
  },
  { value: "readme", label: "README.md", size: "2" },
];

export const parity: readonly ParityCase[] = [
  {
    name: "table",
    composed: (
      <Table
        id="flat"
        label="Files"
        defaultSort={{ column: "name", direction: "ascending" }}
        items={FLAT}
        columns={COLUMNS}
      />
    ),
    parts: (
      <TableRoot
        id="flat"
        label="Files"
        defaultSort={{ column: "name", direction: "ascending" }}
        items={FLAT}
      >
        <TableGrid>
          <TableHeader>
            <TableHeaderRow>
              <TableColumnHeader column="name" sortable>
                <TableSortTrigger>
                  Name
                  <TableSortIndicator />
                </TableSortTrigger>
              </TableColumnHeader>
              <TableColumnHeader column="size" aria-label="Size">
                kB
              </TableColumnHeader>
            </TableHeaderRow>
          </TableHeader>
          <TableBody>
            {(row) => (
              <TableRow value={row.value}>
                <TableCell column="name" header>
                  {row.node.label}
                </TableCell>
                <TableCell column="size">{(row.node as Entry).size}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </TableGrid>
      </TableRoot>
    ),
  },
  {
    name: "table",
    composed: (
      <Table
        id="nested"
        label="Files"
        selectionMode="multiple"
        defaultExpanded={["src"]}
        defaultValue={["main"]}
        items={NESTED}
        columns={COLUMNS}
      />
    ),
    parts: (
      <TableRoot
        id="nested"
        label="Files"
        selectionMode="multiple"
        defaultExpanded={["src"]}
        defaultValue={["main"]}
        items={NESTED}
      >
        <TableGrid>
          <TableHeader>
            <TableHeaderRow>
              <TableColumnHeader column="name" sortable>
                <TableSortTrigger>
                  Name
                  <TableSortIndicator />
                </TableSortTrigger>
              </TableColumnHeader>
              <TableColumnHeader column="size" aria-label="Size">
                kB
              </TableColumnHeader>
            </TableHeaderRow>
          </TableHeader>
          <TableBody>
            {(row) => (
              <TableRow value={row.value}>
                <TableCell column="name" header>
                  <TableExpandTrigger />
                  {row.node.label}
                </TableCell>
                <TableCell column="size">{(row.node as Entry).size}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </TableGrid>
      </TableRoot>
    ),
  },
];
