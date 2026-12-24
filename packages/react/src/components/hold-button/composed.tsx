import type { ReactNode } from "react";
import {
  HoldButtonGauge,
  HoldButtonLabel,
  HoldButtonRoot,
  type HoldButtonRootProps,
} from "./hold-button";

export interface HoldButtonComposedProps extends Omit<HoldButtonRootProps, "children"> {
  /** The label, and the control's accessible name. */
  readonly children?: ReactNode;
}

export function HoldButton(props: HoldButtonComposedProps): ReactNode {
  const { children, ...rest } = props;

  return (
    <HoldButtonRoot {...rest}>
      <HoldButtonGauge />
      <HoldButtonLabel>{children}</HoldButtonLabel>
    </HoldButtonRoot>
  );
}
