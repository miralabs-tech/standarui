import * as iconFill from "@standarui/core/icon-fill";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { useRender } from "../../use-render";

export type IconFillApi = iconFill.IconFillApi<ReactPropTypes>;

const IconFillContext = createPartContext<IconFillApi>("IconFill");

export interface UseIconFillProps extends iconFill.IconFillMachineProps {}

export function useIconFill(props: UseIconFillProps): IconFillApi {
  return iconFill.connect(props, normalizeProps);
}

const MACHINE_PROPS = ["dir", "value", "label", "min", "max", "locale", "formatOptions"] as const;

export interface IconFillRootProps extends UseIconFillProps, PartProps<"span", UseIconFillProps> {}

export function IconFillRoot(props: IconFillRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useIconFill(machineProps);

  return (
    <IconFillContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "span",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </IconFillContext.Provider>
  );
}

export const IconFillOutline: (props: PartProps<"span">) => ReactNode = createPart(
  IconFillContext,
  {
    name: "IconFillOutline",
    element: "span",
    props: (api) => api.getOutlineProps(),
  },
);

export const IconFillFill: (props: PartProps<"span">) => ReactNode = createPart(IconFillContext, {
  name: "IconFillFill",
  element: "span",
  props: (api) => api.getFillProps(),
});
