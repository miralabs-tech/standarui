import * as distributionBar from "@standarui/core/distribution-bar";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type DistributionBarApi = distributionBar.DistributionBarApi<ReactPropTypes>;

const DistributionBarContext = createPartContext<DistributionBarApi>("DistributionBar");

export interface UseDistributionBarProps
  extends distributionBar.DistributionBarMachineProps,
    MachineRuntimeProps {}

export function useDistributionBar(props: UseDistributionBarProps): DistributionBarApi {
  return distributionBar.connect(useMachine(distributionBar.machine, props), normalizeProps);
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "label",
  "description",
  "segments",
  "total",
  "locale",
  "formatOptions",
] as const;

export interface DistributionBarRootProps
  extends UseDistributionBarProps,
    PartProps<"div", UseDistributionBarProps> {}

export function DistributionBarRoot(props: DistributionBarRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useDistributionBar(machineProps);

  return (
    <DistributionBarContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </DistributionBarContext.Provider>
  );
}

export const DistributionBarTrack: (props: PartProps<"svg">) => ReactNode = createPart(
  DistributionBarContext,
  { name: "DistributionBarTrack", element: "svg", props: (api) => api.getTrackProps() },
);

const Description: (props: PartProps<"desc">) => ReactNode = createPart(DistributionBarContext, {
  name: "DistributionBarDescription",
  element: "desc",
  props: (api) => api.getDescriptionProps(),
});

/** Goes inside the track. Renders nothing when there is nothing to describe. */
export function DistributionBarDescription(props: PartProps<"desc">): ReactNode {
  const api = DistributionBarContext.usePart("DistributionBarDescription");
  if (api.description === "") return null;
  return <Description {...props}>{props.children ?? api.description}</Description>;
}

export interface DistributionBarSegmentProps
  extends distributionBar.DistributionBarSegmentProps,
    PartProps<"rect", distributionBar.DistributionBarSegmentProps> {}

/** Renders nothing for a zero, negative or missing value. */
export function DistributionBarSegment(props: DistributionBarSegmentProps): ReactNode {
  const [own, rest] = splitProps(props, ["segmentKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = DistributionBarContext.usePart("DistributionBarSegment");
  const element = useRender({
    render,
    asChild,
    element: "rect",
    props: api.getSegmentProps(own),
    elementProps,
    children,
  });

  return api.hasSegment(own.segmentKey) ? element : null;
}

export const DistributionBarLegend: (props: PartProps<"ul">) => ReactNode = createPart(
  DistributionBarContext,
  { name: "DistributionBarLegend", element: "ul", props: (api) => api.getLegendProps() },
);

export interface DistributionBarLegendItemProps
  extends distributionBar.DistributionBarSegmentProps,
    PartProps<"li", distributionBar.DistributionBarSegmentProps> {}

export function DistributionBarLegendItem(props: DistributionBarLegendItemProps): ReactNode {
  const [own, rest] = splitProps(props, ["segmentKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = DistributionBarContext.usePart("DistributionBarLegendItem");

  return useRender({
    render,
    asChild,
    element: "li",
    props: api.getLegendItemProps(own),
    elementProps,
    children,
  });
}

export interface DistributionBarLegendPartProps
  extends distributionBar.DistributionBarSegmentProps,
    PartProps<"span", distributionBar.DistributionBarSegmentProps> {}

export function DistributionBarLegendMarker(props: DistributionBarLegendPartProps): ReactNode {
  const [own, rest] = splitProps(props, ["segmentKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = DistributionBarContext.usePart("DistributionBarLegendMarker");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getLegendMarkerProps(own),
    elementProps,
    children,
  });
}

export function DistributionBarLegendLabel(props: DistributionBarLegendPartProps): ReactNode {
  const [own, rest] = splitProps(props, ["segmentKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = DistributionBarContext.usePart("DistributionBarLegendLabel");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getLegendLabelProps(own),
    elementProps,
    children: children ?? api.getLabel(own.segmentKey),
  });
}

export function DistributionBarLegendValue(props: DistributionBarLegendPartProps): ReactNode {
  const [own, rest] = splitProps(props, ["segmentKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = DistributionBarContext.usePart("DistributionBarLegendValue");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getLegendValueProps(own),
    elementProps,
    children: children ?? api.getValueText(own.segmentKey),
  });
}
