import type { ReactNode } from "react";
import { CheckMarkPath, CheckMarkRoot, type CheckMarkRootProps } from "./check-mark";

export interface CheckMarkComposedProps extends Omit<CheckMarkRootProps, "children"> {
  /** Names the mark as an image. */
  readonly label?: string | undefined;
}

export function CheckMark(props: CheckMarkComposedProps): ReactNode {
  return (
    <CheckMarkRoot {...props}>
      <CheckMarkPath />
    </CheckMarkRoot>
  );
}
