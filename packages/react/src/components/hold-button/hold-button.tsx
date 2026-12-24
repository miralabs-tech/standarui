import * as holdButton from "@standarui/core/hold-button";
import { isValidElement, type ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { type RenderProp, useRender } from "../../use-render";

export type HoldButtonApi = holdButton.HoldButtonApi<ReactPropTypes>;

const HoldButtonContext = createPartContext<HoldButtonApi>("HoldButton");

export interface UseHoldButtonProps
  extends holdButton.HoldButtonMachineProps,
    MachineRuntimeProps {}

export function useHoldButton(props: UseHoldButtonProps): HoldButtonApi {
  return holdButton.connect(useMachine(holdButton.machine, props), normalizeProps);
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "disabled",
  "focusableWhenDisabled",
  "nativeButton",
  "duration",
  "releaseDuration",
  "confirmedDuration",
  "armedDuration",
  "confirmAgainText",
  "onConfirm",
] as const;

export interface HoldButtonRootProps
  extends UseHoldButtonProps,
    PartProps<"button", UseHoldButtonProps> {}

function isNativeButton(render: RenderProp | undefined, asChild: boolean | undefined): boolean {
  if (asChild === true) return false;
  if (render === undefined) return true;
  if (!isValidElement(render)) return false;
  return render.type === "button";
}

export function HoldButtonRoot(props: HoldButtonRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;

  const api = useHoldButton({
    nativeButton: isNativeButton(render, asChild),
    ...machineProps,
  });

  return (
    <HoldButtonContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "button",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </HoldButtonContext.Provider>
  );
}

export type HoldButtonGaugeProps = PartProps<"span">;

export const HoldButtonGauge: (props: HoldButtonGaugeProps) => ReactNode = createPart<
  HoldButtonApi,
  "span"
>(HoldButtonContext, {
  name: "HoldButtonGauge",
  element: "span",
  props: (api) => api.getGaugeProps(),
});

export type HoldButtonLabelProps = PartProps<"span">;

export const HoldButtonLabel: (props: HoldButtonLabelProps) => ReactNode = createPart<
  HoldButtonApi,
  "span"
>(HoldButtonContext, {
  name: "HoldButtonLabel",
  element: "span",
  props: (api) => api.getLabelProps(),
});
