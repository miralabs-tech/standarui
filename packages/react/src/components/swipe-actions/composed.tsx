import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import {
  SwipeActionsContent,
  SwipeActionsGroup,
  SwipeActionsMenu,
  SwipeActionsRoot,
  type UseSwipeActionsProps,
} from "./swipe-actions";

export interface SwipeActionsParts {
  readonly content?: PartProps<"div"> | undefined;
  readonly group?: PartProps<"div"> | undefined;
  readonly trigger?: PartProps<"button"> | undefined;
}

export interface SwipeActionsComposedProps
  extends UseSwipeActionsProps,
    Omit<PartProps<"div", UseSwipeActionsProps>, "children"> {
  /** The row. */
  readonly children?: ReactNode;
  /** The drawing on the menu trigger. */
  readonly menuIcon?: ReactNode;
  readonly parts?: SwipeActionsParts | undefined;
}

export function SwipeActions(props: SwipeActionsComposedProps): ReactNode {
  const { children, menuIcon, parts, ...root } = props;

  return (
    <SwipeActionsRoot {...root}>
      <SwipeActionsGroup {...parts?.group} side="start" />
      <SwipeActionsGroup {...parts?.group} side="end" />
      <SwipeActionsContent {...parts?.content}>
        {children}
        <SwipeActionsMenu icon={menuIcon} trigger={parts?.trigger} />
      </SwipeActionsContent>
    </SwipeActionsRoot>
  );
}
