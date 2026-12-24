import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import { IconFillFill, IconFillOutline, IconFillRoot, type UseIconFillProps } from "./icon-fill";

export interface IconFillParts {
  readonly outline?: PartProps<"span"> | undefined;
  readonly fill?: PartProps<"span"> | undefined;
}

export interface IconFillComposedProps
  extends UseIconFillProps,
    Omit<PartProps<"span", UseIconFillProps>, "children" | "fill"> {
  readonly outline: ReactNode;
  readonly fill: ReactNode;
  readonly parts?: IconFillParts | undefined;
}

export function IconFill(props: IconFillComposedProps): ReactNode {
  const { outline, fill, parts, ...root } = props;

  return (
    <IconFillRoot {...root}>
      <IconFillOutline {...parts?.outline}>{outline}</IconFillOutline>
      <IconFillFill {...parts?.fill}>{fill}</IconFillFill>
    </IconFillRoot>
  );
}
