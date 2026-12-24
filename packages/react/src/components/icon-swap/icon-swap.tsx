import * as iconSwap from "@standarui/core/icon-swap";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { useRender } from "../../use-render";

export type IconSwapApi = iconSwap.IconSwapApi<ReactPropTypes>;

const IconSwapContext = createPartContext<IconSwapApi>("IconSwap");

export function useIconSwap(props: iconSwap.IconSwapMachineProps): IconSwapApi {
  return iconSwap.connect(props, normalizeProps);
}

const MACHINE_PROPS = ["swapped"] as const;

export interface IconSwapRootProps
  extends iconSwap.IconSwapMachineProps,
    PartProps<"span", iconSwap.IconSwapMachineProps> {}

export function IconSwapRoot(props: IconSwapRootProps): ReactNode {
  const [ownProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useIconSwap(ownProps);

  return (
    <IconSwapContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "span",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </IconSwapContext.Provider>
  );
}

export type IconSwapFromProps = PartProps<"span">;

export const IconSwapFrom: (props: IconSwapFromProps) => ReactNode = createPart<
  IconSwapApi,
  "span"
>(IconSwapContext, {
  name: "IconSwapFrom",
  element: "span",
  props: (api) => api.getFromProps(),
});

export type IconSwapToProps = PartProps<"span">;

export const IconSwapTo: (props: IconSwapToProps) => ReactNode = createPart<IconSwapApi, "span">(
  IconSwapContext,
  {
    name: "IconSwapTo",
    element: "span",
    props: (api) => api.getToProps(),
  },
);
