import type { ReactNode } from "react";
import { IconSwapFrom, IconSwapRoot, type IconSwapRootProps, IconSwapTo } from "./icon-swap";

export interface IconSwapComposedProps extends Omit<IconSwapRootProps, "children"> {
  /** The icon shown until `swapped`. */
  readonly from?: ReactNode;
  /** The icon shown once `swapped`. */
  readonly to?: ReactNode;
}

export function IconSwap(props: IconSwapComposedProps): ReactNode {
  const { from, to, ...rest } = props;

  return (
    <IconSwapRoot {...rest}>
      <IconSwapFrom>{from}</IconSwapFrom>
      <IconSwapTo>{to}</IconSwapTo>
    </IconSwapRoot>
  );
}
