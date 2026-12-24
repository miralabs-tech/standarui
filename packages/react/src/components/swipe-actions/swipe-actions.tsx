import * as swipeActions from "@standarui/core/swipe-actions";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";
import { Menu } from "../menu/composed";

export type SwipeActionsApi = swipeActions.SwipeActionsApi<ReactPropTypes>;

const SwipeActionsContext = createPartContext<SwipeActionsApi>("SwipeActions");

export interface UseSwipeActionsProps
  extends swipeActions.SwipeActionsMachineProps,
    MachineRuntimeProps {}

export function useSwipeActions(props: UseSwipeActionsProps): SwipeActionsApi {
  return swipeActions.connect(useMachine(swipeActions.machine, props), normalizeProps);
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "actions",
  "menuLabel",
  "disabled",
  "onOpenChange",
] as const;

export interface SwipeActionsRootProps
  extends UseSwipeActionsProps,
    PartProps<"div", UseSwipeActionsProps> {}

export function SwipeActionsRoot(props: SwipeActionsRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useSwipeActions(machineProps);

  return (
    <SwipeActionsContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </SwipeActionsContext.Provider>
  );
}

export const SwipeActionsContent: (props: PartProps<"div">) => ReactNode = createPart(
  SwipeActionsContext,
  {
    name: "SwipeActionsContent",
    element: "div",
    props: (api) => api.getContentProps(),
  },
);

export interface SwipeActionsActionProps extends PartProps<"button"> {
  /** The `key` of the action in `actions`. */
  readonly actionKey: string;
}

export function SwipeActionsAction(props: SwipeActionsActionProps): ReactNode {
  const { actionKey, render, asChild, children, ...elementProps } = props;
  const api = SwipeActionsContext.usePart("SwipeActionsAction");

  return useRender({
    render,
    asChild,
    element: "button",
    props: api.getActionProps({ key: actionKey }),
    elementProps,
    children: children ?? api.actions.find((action) => action.key === actionKey)?.label,
  });
}

export interface SwipeActionsGroupProps extends PartProps<"div"> {
  readonly side: swipeActions.SwipeActionsSide;
}

/** Renders the actions of its side. Nothing when the side has none. */
export function SwipeActionsGroup(props: SwipeActionsGroupProps): ReactNode {
  const { side, render, asChild, children, ...elementProps } = props;
  const api = SwipeActionsContext.usePart("SwipeActionsGroup");
  const own = api.actions.filter((action) => action.side === side);
  const node = useRender({
    render,
    asChild,
    element: "div",
    props: api.getGroupProps({ side }),
    elementProps,
    children:
      children ??
      own.map((action) => <SwipeActionsAction key={action.key} actionKey={action.key} />),
  });

  return own.length === 0 ? null : node;
}

export interface SwipeActionsMenuProps {
  /** The drawing on the trigger, decorative. */
  readonly icon?: ReactNode;
  readonly trigger?: PartProps<"button"> | undefined;
}

export function SwipeActionsMenu(props: SwipeActionsMenuProps): ReactNode {
  const api = SwipeActionsContext.usePart("SwipeActionsMenu");
  const trigger = api.getTriggerProps();

  return (
    <Menu
      ids={{ trigger: trigger.id as string }}
      items={api.actions.map((action) => ({
        value: action.key,
        label: action.label,
        disabled: action.disabled,
        ...(action.destructive === true ? { "data-destructive": "" } : {}),
      }))}
      onSelect={({ value }) => api.select(value)}
      trigger={
        <button {...trigger} {...props.trigger}>
          <span aria-hidden="true">
            {props.icon ?? (
              <svg viewBox="0 0 16 16" width="16" height="16" focusable="false" aria-hidden="true">
                <path
                  d="M3 8h.01M8 8h.01M13 8h.01"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </span>
        </button>
      }
    />
  );
}
