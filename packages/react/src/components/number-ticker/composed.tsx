import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import {
  NumberTickerRoot,
  NumberTickerValue,
  type NumberTickerValueProps,
  NumberTickerVisual,
  type NumberTickerVisualProps,
  type UseNumberTickerProps,
} from "./number-ticker";

export interface NumberTickerParts {
  readonly visual?: NumberTickerVisualProps | undefined;
  readonly value?: NumberTickerValueProps | undefined;
}

export interface NumberTickerComposedProps
  extends UseNumberTickerProps,
    Omit<PartProps<"span", UseNumberTickerProps>, "children"> {
  readonly parts?: NumberTickerParts | undefined;
}

export function NumberTicker(props: NumberTickerComposedProps): ReactNode {
  const { parts, ...root } = props;

  return (
    <NumberTickerRoot {...root}>
      <NumberTickerVisual {...parts?.visual} />
      <NumberTickerValue {...parts?.value} />
    </NumberTickerRoot>
  );
}
