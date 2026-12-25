import { Button } from "@standarui/react/button";
import { Table, type TableColumn, type TableSort } from "@standarui/react/table";
import { type ReactNode, useState } from "react";

interface Entry {
  readonly value: string;
  readonly label: string;
  readonly size?: number | undefined;
  readonly modified: string;
  readonly children?: readonly Entry[] | undefined;
}

const FILES: readonly Entry[] = [
  {
    value: "src",
    label: "src",
    modified: "2026-12-20",
    children: [
      {
        value: "components",
        label: "components",
        modified: "2026-12-18",
        children: [
          { value: "button.tsx", label: "button.tsx", size: 2140, modified: "2026-12-18" },
          { value: "table.tsx", label: "table.tsx", size: 11_870, modified: "2026-12-12" },
        ],
      },
      { value: "app.tsx", label: "app.tsx", size: 4320, modified: "2026-12-20" },
      { value: "main.tsx", label: "main.tsx", size: 610, modified: "2026-11-30" },
    ],
  },
  {
    value: "docs",
    label: "docs",
    modified: "2026-12-08",
    children: [{ value: "guide.md", label: "guide.md", size: 8250, modified: "2026-12-08" }],
  },
  { value: "package.json", label: "package.json", size: 1280, modified: "2026-12-15" },
  { value: "README.md", label: "README.md", size: 3460, modified: "2026-10-02" },
];

const DATE = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

function compare(a: Entry, b: Entry, column: string): number {
  if (column === "size") return (a.size ?? 0) - (b.size ?? 0);
  if (column === "modified") return a.modified.localeCompare(b.modified);
  return a.label.localeCompare(b.label);
}

function sortItems(items: readonly Entry[], sort: TableSort | null): readonly Entry[] {
  if (sort === null) return items;
  const sign = sort.direction === "ascending" ? 1 : -1;
  return items
    .map((item) =>
      item.children === undefined ? item : { ...item, children: sortItems(item.children, sort) },
    )
    .sort(
      (a, b) =>
        Number(a.children === undefined) - Number(b.children === undefined) ||
        sign * compare(a, b, sort.column),
    );
}

export function TableBasic(): ReactNode {
  const [sort, setSort] = useState<TableSort | null>(null);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [last, setLast] = useState("Nothing opened yet");

  const columns: readonly TableColumn<Entry>[] = [
    { value: "name", label: "Name", sortable: true, cell: (item) => item.label },
    {
      value: "size",
      label: "Size",
      sortable: true,
      sortFirst: "descending",
      cell: (item) => (item.size === undefined ? null : `${item.size.toLocaleString("en")} B`),
    },
    {
      value: "modified",
      label: "Modified",
      sortable: true,
      sortFirst: "descending",
      cell: (item) => DATE.format(new Date(item.modified)),
    },
    {
      value: "actions",
      label: "Actions",
      header: null,
      cell: (item) => (
        <Button aria-label={`Open ${item.label}`} onClick={() => setLast(`Opened ${item.label}`)}>
          Open
        </Button>
      ),
    },
  ];

  return (
    <div data-demo="table">
      <Table
        label="Files"
        items={sortItems(FILES, sort)}
        columns={columns}
        sort={sort}
        onSortChange={(details) => setSort(details.sort)}
        selectionMode="multiple"
        selectAllLabel="Select all"
        value={selected}
        onValueChange={({ value }) => setSelected(value)}
        defaultExpanded={["src"]}
        onAction={({ value }) => setLast(`Opened ${value}`)}
      />
      <p>
        {last}. {selected.length} selected.
      </p>
    </div>
  );
}
