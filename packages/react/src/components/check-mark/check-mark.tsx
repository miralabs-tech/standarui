import * as checkMark from "@standarui/core/check-mark";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { useRender } from "../../use-render";

export type CheckMarkApi = checkMark.CheckMarkApi<ReactPropTypes>;

const CheckMarkContext = createPartContext<CheckMarkApi>("CheckMark");

export function useCheckMark(props: checkMark.CheckMarkMachineProps): CheckMarkApi {
  return checkMark.connect(props, normalizeProps);
}

const MACHINE_PROPS = ["drawn", "label"] as const;

export interface CheckMarkRootProps
  extends checkMark.CheckMarkMachineProps,
    PartProps<"svg", checkMark.CheckMarkMachineProps> {}

export function CheckMarkRoot(props: CheckMarkRootProps): ReactNode {
  const [ownProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useCheckMark(ownProps);

  return (
    <CheckMarkContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "svg",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </CheckMarkContext.Provider>
  );
}

export type CheckMarkPathProps = PartProps<"path">;

export const CheckMarkPath: (props: CheckMarkPathProps) => ReactNode = createPart<
  CheckMarkApi,
  "path"
>(CheckMarkContext, {
  name: "CheckMarkPath",
  element: "path",
  props: (api) => api.getPathProps(),
});
