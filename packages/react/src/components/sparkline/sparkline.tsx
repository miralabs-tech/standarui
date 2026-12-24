import * as sparkline from "@standarui/core/sparkline";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type SparklineApi = sparkline.SparklineApi<ReactPropTypes>;

const SparklineContext = createPartContext<SparklineApi>("Sparkline");

export interface UseSparklineProps extends sparkline.SparklineMachineProps, MachineRuntimeProps {}

export function useSparkline(props: UseSparklineProps): SparklineApi {
  return sparkline.connect(useMachine(sparkline.machine, props), normalizeProps);
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "label",
  "description",
  "values",
  "variant",
  "min",
  "max",
  "gap",
  "locale",
  "formatOptions",
] as const;

export interface SparklineRootProps
  extends UseSparklineProps,
    PartProps<"svg", UseSparklineProps> {}

export function SparklineRoot(props: SparklineRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useSparkline(machineProps);

  return (
    <SparklineContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "svg",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </SparklineContext.Provider>
  );
}

export interface SparklineBarProps
  extends sparkline.SparklineBarProps,
    PartProps<"rect", sparkline.SparklineBarProps> {}

/** Renders nothing for a gap. */
export function SparklineBar(props: SparklineBarProps): ReactNode {
  const [barProps, rest] = splitProps(props, ["index"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = SparklineContext.usePart("SparklineBar");
  const element = useRender({
    render,
    asChild,
    element: "rect",
    props: api.getBarProps(barProps),
    elementProps,
    children,
  });

  return api.hasBar(barProps.index) ? element : null;
}

export function SparklineLine(props: PartProps<"path">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = SparklineContext.usePart("SparklineLine");
  const line = useRender({
    render,
    asChild,
    element: "path",
    props: api.getLineProps(),
    elementProps,
    children,
  });

  // biome-ignore lint/a11y/noSvgWithoutTitle: the core hides it; the root svg carries the name.
  return <svg {...api.getLineViewportProps()}>{line}</svg>;
}

const Description: (props: PartProps<"desc">) => ReactNode = createPart(SparklineContext, {
  name: "SparklineDescription",
  element: "desc",
  props: (api) => api.getDescriptionProps(),
});

/** Renders nothing when there is nothing to describe. */
export function SparklineDescription(props: PartProps<"desc">): ReactNode {
  const api = SparklineContext.usePart("SparklineDescription");
  if (api.description === "") return null;
  return <Description {...props}>{props.children ?? api.description}</Description>;
}
