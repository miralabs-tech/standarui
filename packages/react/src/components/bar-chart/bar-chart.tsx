import * as barChart from "@standarui/core/bar-chart";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { useIntentScopeHost } from "../../nav";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type BarChartApi = barChart.BarChartApi<ReactPropTypes>;

const BarChartContext = createPartContext<BarChartApi>("BarChart");

export interface UseBarChartProps<Row extends object = object>
  extends barChart.BarChartMachineProps<Row>,
    MachineRuntimeProps {}

export function useBarChart<Row extends object>(props: UseBarChartProps<Row>): BarChartApi {
  const host = useIntentScopeHost();
  const service = useMachine(barChart.machine, {
    ...props,
    // `null` is how a consumer says "no gamepad" under a provider, so `??` would not do.
    intents: props.intents === undefined ? host : props.intents,
  });

  return barChart.connect(service, normalizeProps);
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "label",
  "description",
  "data",
  "category",
  "series",
  "min",
  "max",
  "tickCount",
  "groupGap",
  "barGap",
  "locale",
  "formatOptions",
  "intents",
  "onActiveChange",
] as const;

export interface BarChartRootProps<Row extends object = object>
  extends UseBarChartProps<Row>,
    PartProps<"div", UseBarChartProps> {}

export function BarChartRoot<Row extends object>(props: BarChartRootProps<Row>): ReactNode {
  const [machineProps, rest] = splitProps(props as unknown as BarChartRootProps, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useBarChart(machineProps);

  return (
    <BarChartContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </BarChartContext.Provider>
  );
}

export const BarChartPlot: (props: PartProps<"svg">) => ReactNode = createPart(BarChartContext, {
  name: "BarChartPlot",
  element: "svg",
  props: (api) => api.getPlotProps(),
});

const Description: (props: PartProps<"desc">) => ReactNode = createPart(BarChartContext, {
  name: "BarChartDescription",
  element: "desc",
  props: (api) => api.getDescriptionProps(),
});

/** Goes inside the plot. Renders nothing when there is nothing to describe. */
export function BarChartDescription(props: PartProps<"desc">): ReactNode {
  const api = BarChartContext.usePart("BarChartDescription");
  if (api.description === "") return null;
  return <Description {...props}>{props.children ?? api.description}</Description>;
}

export interface BarChartGridlineProps extends PartProps<"line"> {
  readonly value: number;
}

export function BarChartGridline(props: BarChartGridlineProps): ReactNode {
  const [own, rest] = splitProps(props, ["value"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = BarChartContext.usePart("BarChartGridline");

  return useRender({
    render,
    asChild,
    element: "line",
    props: api.getGridlineProps(own),
    elementProps,
    children,
  });
}

/** One gridline per tick. */
export function BarChartGridlines(props: PartProps<"line">): ReactNode {
  const api = BarChartContext.usePart("BarChartGridlines");
  return api.ticks.map((tick) => (
    <BarChartGridline {...props} key={tick.value} value={tick.value} />
  ));
}

export interface BarChartGroupProps extends PartProps<"g"> {
  readonly index: number;
}

export function BarChartGroup(props: BarChartGroupProps): ReactNode {
  const [own, rest] = splitProps(props, ["index"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = BarChartContext.usePart("BarChartGroup");

  return useRender({
    render,
    asChild,
    element: "g",
    props: api.getGroupProps(own),
    elementProps,
    children,
  });
}

export interface BarChartBarProps
  extends barChart.BarChartBarProps,
    PartProps<"rect", barChart.BarChartBarProps> {}

/** Renders nothing for a null or missing value. */
export function BarChartBar(props: BarChartBarProps): ReactNode {
  const [own, rest] = splitProps(props, ["index", "seriesKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = BarChartContext.usePart("BarChartBar");
  const element = useRender({
    render,
    asChild,
    element: "rect",
    props: api.getBarProps(own),
    elementProps,
    children,
  });

  return api.hasBar(own) ? element : null;
}

export const BarChartAxis: (props: PartProps<"div">) => ReactNode = createPart(BarChartContext, {
  name: "BarChartAxis",
  element: "div",
  props: (api) => api.getAxisProps(),
});

export interface BarChartTickLabelProps extends PartProps<"span"> {
  readonly value: number;
}

export function BarChartTickLabel(props: BarChartTickLabelProps): ReactNode {
  const [own, rest] = splitProps(props, ["value"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = BarChartContext.usePart("BarChartTickLabel");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getTickLabelProps(own),
    elementProps,
    children: children ?? api.ticks.find((tick) => tick.value === own.value)?.label,
  });
}

/** One label per tick. */
export function BarChartTickLabels(props: PartProps<"span">): ReactNode {
  const api = BarChartContext.usePart("BarChartTickLabels");
  return api.ticks.map((tick) => (
    <BarChartTickLabel {...props} key={tick.value} value={tick.value} />
  ));
}

export interface BarChartCategoryLabelProps extends PartProps<"span"> {
  readonly index: number;
}

export function BarChartCategoryLabel(props: BarChartCategoryLabelProps): ReactNode {
  const [own, rest] = splitProps(props, ["index"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = BarChartContext.usePart("BarChartCategoryLabel");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getCategoryLabelProps(own),
    elementProps,
    children: children ?? api.getCategory(own.index),
  });
}

/** Shows the active bar's category, series label and value unless given children. */
export function BarChartTooltip(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = BarChartContext.usePart("BarChartTooltip");
  const bar = api.activeBar;

  return useRender({
    render,
    asChild,
    element: "div",
    props: api.getTooltipProps(),
    elementProps,
    children:
      children ??
      (bar === null ? null : (
        <>
          <span>{bar.category}</span> <span>{bar.seriesLabel}</span> <span>{bar.valueText}</span>
        </>
      )),
  });
}

export const BarChartLegend: (props: PartProps<"ul">) => ReactNode = createPart(BarChartContext, {
  name: "BarChartLegend",
  element: "ul",
  props: (api) => api.getLegendProps(),
});

export interface BarChartLegendItemProps extends PartProps<"li"> {
  readonly seriesKey: string;
}

export function BarChartLegendItem(props: BarChartLegendItemProps): ReactNode {
  const [own, rest] = splitProps(props, ["seriesKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = BarChartContext.usePart("BarChartLegendItem");

  return useRender({
    render,
    asChild,
    element: "li",
    props: api.getLegendItemProps(own),
    elementProps,
    children,
  });
}

export interface BarChartLegendMarkerProps extends PartProps<"span"> {
  readonly seriesKey: string;
}

export function BarChartLegendMarker(props: BarChartLegendMarkerProps): ReactNode {
  const [own, rest] = splitProps(props, ["seriesKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = BarChartContext.usePart("BarChartLegendMarker");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getLegendMarkerProps(own),
    elementProps,
    children,
  });
}
