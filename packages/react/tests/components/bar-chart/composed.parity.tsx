import {
  BarChartAxis,
  BarChartBar,
  BarChartCategoryLabel,
  BarChartDescription,
  BarChartGridlines,
  BarChartGroup,
  BarChartPlot,
  BarChartRoot,
  BarChartTickLabels,
  BarChartTooltip,
} from "../../../src/components/bar-chart/bar-chart";
import { BarChart } from "../../../src/components/bar-chart/composed";
import type { ParityCase } from "../../composed.harness";

const DATA = [{ day: "Mon", done: 4 }];
const SERIES = [{ key: "done", label: "Done" }] as const;

export const parity: readonly ParityCase[] = [
  {
    name: "bar-chart",
    composed: <BarChart id="tasks" label="Tasks" data={DATA} category="day" series={SERIES} />,
    parts: (
      <BarChartRoot id="tasks" label="Tasks" data={DATA} category="day" series={SERIES}>
        <BarChartAxis>
          <BarChartTickLabels />
        </BarChartAxis>
        <BarChartPlot>
          <BarChartDescription />
          <BarChartGridlines />
          <BarChartGroup index={0}>
            <BarChartBar index={0} seriesKey="done" />
          </BarChartGroup>
        </BarChartPlot>
        <BarChartCategoryLabel index={0} />
        <BarChartTooltip />
      </BarChartRoot>
    ),
  },
];
