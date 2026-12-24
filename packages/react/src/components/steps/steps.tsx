import * as steps from "@standarui/core/steps";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { useRender } from "../../use-render";

export type StepsApi = steps.StepsApi<ReactPropTypes>;

const StepsContext = createPartContext<StepsApi>("Steps");

export interface UseStepsProps extends steps.StepsMachineProps {}

export function useSteps(props: UseStepsProps): StepsApi {
  return steps.connect(props, normalizeProps);
}

const MACHINE_PROPS = ["dir", "locale", "label", "steps", "positionText", "stateText"] as const;

export interface StepsRootProps extends UseStepsProps, PartProps<"div", UseStepsProps> {}

export function StepsRoot(props: StepsRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useSteps(machineProps);

  return (
    <StepsContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </StepsContext.Provider>
  );
}

/** Renders nothing when there is no step. */
export function StepsStatus(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = StepsContext.usePart("StepsStatus");
  const element = useRender({
    render,
    asChild,
    element: "div",
    props: api.getStatusProps(),
    elementProps,
    children: children ?? api.statusText,
  });

  return api.total === 0 ? null : element;
}

export const StepsList: (props: PartProps<"ol">) => ReactNode = createPart(StepsContext, {
  name: "StepsList",
  element: "ol",
  props: (api) => api.getListProps(),
});

export interface StepsItemProps
  extends steps.StepsItemProps,
    PartProps<"li", steps.StepsItemProps> {}

export function StepsItem(props: StepsItemProps): ReactNode {
  const [own, rest] = splitProps(props, ["stepKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = StepsContext.usePart("StepsItem");

  return useRender({
    render,
    asChild,
    element: "li",
    props: api.getItemProps(own),
    elementProps,
    children,
  });
}

export interface StepsItemPartProps
  extends steps.StepsItemProps,
    PartProps<"span", steps.StepsItemProps> {}

export function StepsMarker(props: StepsItemPartProps): ReactNode {
  const [own, rest] = splitProps(props, ["stepKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = StepsContext.usePart("StepsMarker");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getMarkerProps(own),
    elementProps,
    children,
  });
}

export function StepsItemLabel(props: StepsItemPartProps): ReactNode {
  const [own, rest] = splitProps(props, ["stepKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = StepsContext.usePart("StepsItemLabel");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getItemLabelProps(own),
    elementProps,
    children: children ?? api.getLabel(own.stepKey),
  });
}

/** Renders nothing without a value. */
export function StepsItemValue(props: StepsItemPartProps): ReactNode {
  const [own, rest] = splitProps(props, ["stepKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = StepsContext.usePart("StepsItemValue");
  const text = api.getValueText(own.stepKey);
  const element = useRender({
    render,
    asChild,
    element: "span",
    props: api.getItemValueProps(own),
    elementProps,
    children: children ?? text,
  });

  return text === "" ? null : element;
}

export function StepsItemState(props: StepsItemPartProps): ReactNode {
  const [own, rest] = splitProps(props, ["stepKey"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = StepsContext.usePart("StepsItemState");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getItemStateProps(own),
    elementProps,
    children: children ?? api.getStateText(own.stepKey),
  });
}
