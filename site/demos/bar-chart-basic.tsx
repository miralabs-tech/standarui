import { BarChart } from "@standarui/react/bar-chart";
import type { ReactNode } from "react";

const DATA = [
  { day: "Mon", done: 4, planned: 6 },
  { day: "Tue", done: 7, planned: 6 },
  { day: "Wed", done: 5, planned: 8 },
  { day: "Thu", done: 9, planned: 8 },
];

export function BarChartBasic(): ReactNode {
  return (
    <BarChart
      label="Tasks this week"
      data={DATA}
      category="day"
      series={[
        { key: "done", label: "Done" },
        { key: "planned", label: "Planned" },
      ]}
    />
  );
}
