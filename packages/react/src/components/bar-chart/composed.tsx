import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import {
  BarChartAxis,
  BarChartBar,
  BarChartCategoryLabel,
  BarChartDescription,
  BarChartGridlines,
  BarChartGroup,
  BarChartLegend,
  BarChartLegendItem,
  BarChartLegendMarker,
  BarChartPlot,
  BarChartRoot,
  BarChartTickLabels,
  BarChartTooltip,
  type UseBarChartProps,
} from "./bar-chart";

export interface BarChartParts {
  readonly plot?: PartProps<"svg"> | undefined;
  readonly bar?: PartProps<"rect"> | undefined;
  readonly gridline?: PartProps<"line"> | undefined;
  readonly tooltip?: PartProps<"div"> | undefined;
  readonly legend?: PartProps<"ul"> | undefined;
}

export interface BarChartComposedProps<Row extends object = object>
  extends UseBarChartProps<Row>,
    Omit<PartProps<"div", UseBarChartProps>, "children"> {
  /** Defaults to true when there are two series or more. */
  readonly legend?: boolean | undefined;
  /** The value and category axis texts. Defaults to true. */
  readonly axis?: boolean | undefined;
  readonly parts?: BarChartParts | undefined;
}

export function BarChart<Row extends object>(props: BarChartComposedProps<Row>): ReactNode {
  const { legend, axis = true, parts, ...root } = props;

  return (
    <BarChartRoot<Row> {...(root as unknown as UseBarChartProps<Row>)}>
      {axis ? (
        <BarChartAxis>
          <BarChartTickLabels />
        </BarChartAxis>
      ) : null}
      <BarChartPlot {...parts?.plot}>
        <BarChartDescription />
        <BarChartGridlines {...parts?.gridline} />
        {root.data.map((_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a group is its row's position.
          <BarChartGroup key={index} index={index}>
            {root.series.map((entry) => (
              <BarChartBar {...parts?.bar} key={entry.key} index={index} seriesKey={entry.key} />
            ))}
          </BarChartGroup>
        ))}
      </BarChartPlot>
      {axis
        ? root.data.map((_, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a label is its row's position.
            <BarChartCategoryLabel key={index} index={index} />
          ))
        : null}
      <BarChartTooltip {...parts?.tooltip} />
      {(legend ?? root.series.length > 1) ? (
        <BarChartLegend {...parts?.legend}>
          {root.series.map((entry) => (
            <BarChartLegendItem key={entry.key} seriesKey={entry.key}>
              <BarChartLegendMarker seriesKey={entry.key} />
              {entry.label}
            </BarChartLegendItem>
          ))}
        </BarChartLegend>
      ) : null}
    </BarChartRoot>
  );
}
