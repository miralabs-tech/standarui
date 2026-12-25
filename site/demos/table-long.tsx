import { Table, type TableColumn, type TableSort } from "@standarui/react/table";
import { type ReactNode, useMemo, useState } from "react";

interface Job {
  readonly value: string;
  readonly label: string;
  readonly status: string;
  readonly duration: number;
}

const STATUSES = ["Passed", "Failed", "Skipped", "Queued"];

const JOBS: readonly Job[] = Array.from({ length: 10_000 }, (_, index) => ({
  value: `job-${index + 1}`,
  label: `Job ${index + 1}`,
  status: STATUSES[(index * 7 + Math.floor(index / 11)) % STATUSES.length] as string,
  duration: ((index * 7919) % 5987) + 13,
}));

const COLUMNS: readonly TableColumn<Job>[] = [
  { value: "name", label: "Name", sortable: true, cell: (job) => job.label },
  { value: "status", label: "Status", sortable: true, cell: (job) => job.status },
  {
    value: "duration",
    label: "Duration",
    sortable: true,
    sortFirst: "descending",
    cell: (job) => `${job.duration.toLocaleString("en")} ms`,
  },
];

function compare(a: Job, b: Job, column: string): number {
  if (column === "status") return a.status.localeCompare(b.status);
  if (column === "duration") return a.duration - b.duration;
  return a.label.localeCompare(b.label, "en", { numeric: true });
}

export function TableLong(): ReactNode {
  const [sort, setSort] = useState<TableSort | null>(null);
  const jobs = useMemo(() => {
    if (sort === null) return JOBS;
    const sign = sort.direction === "ascending" ? 1 : -1;
    return [...JOBS].sort((a, b) => sign * compare(a, b, sort.column));
  }, [sort]);

  return (
    <div data-demo="table-long">
      <Table
        label="Jobs"
        items={jobs}
        columns={COLUMNS}
        sort={sort}
        onSortChange={(details) => setSort(details.sort)}
        selectionMode="single"
        estimateRowSize={36}
      />
    </div>
  );
}
