import * as reorderList from "@standarui/core/reorder-list";
import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type ReorderListApi = reorderList.ReorderListApi<ReactPropTypes>;

const ReorderListContext = createPartContext<ReorderListApi>("ReorderList");
const ItemContext = createPartContext<string>("ReorderListItem");

export interface UseReorderListProps
  extends reorderList.ReorderListMachineProps,
    MachineRuntimeProps {}

export function useReorderList(props: UseReorderListProps): ReorderListApi {
  return reorderList.connect(useMachine(reorderList.machine, props), normalizeProps);
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "items",
  "moveUpLabel",
  "moveDownLabel",
  "onReorder",
  "announceMove",
  "disabled",
] as const;

export interface ReorderListRootProps
  extends UseReorderListProps,
    PartProps<"ul", UseReorderListProps> {}

export function ReorderListRoot(props: ReorderListRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useReorderList(machineProps);

  return (
    <ReorderListContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "ul",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </ReorderListContext.Provider>
  );
}

export interface ReorderListItemProps extends PartProps<"li"> {
  /** The `key` of the item in `items`. */
  readonly itemKey: string;
}

export function ReorderListItem(props: ReorderListItemProps): ReactNode {
  const { itemKey, render, asChild, children, ...elementProps } = props;
  const api = ReorderListContext.usePart("ReorderListItem");
  const node = useRender({
    render,
    asChild,
    element: "li",
    props: api.getItemProps({ key: itemKey }),
    elementProps,
    children,
  });

  return <ItemContext.Provider value={itemKey}>{node}</ItemContext.Provider>;
}

function drawing(glyph: object, path: string): ReactNode {
  return (
    <svg {...glyph} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function ReorderListHandle(props: PartProps<"span">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = ReorderListContext.usePart("ReorderListHandle");
  const key = ItemContext.usePart("ReorderListHandle");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getHandleProps({ key }),
    elementProps,
    children:
      children ??
      drawing(api.getGlyphProps(), "M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01"),
  });
}

export function ReorderListMoveUp(props: PartProps<"button">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = ReorderListContext.usePart("ReorderListMoveUp");
  const key = ItemContext.usePart("ReorderListMoveUp");

  return useRender({
    render,
    asChild,
    element: "button",
    props: api.getMoveUpProps({ key }),
    elementProps,
    children: children ?? drawing(api.getGlyphProps(), "M8 13V3M4 7l4-4 4 4"),
  });
}

export function ReorderListMoveDown(props: PartProps<"button">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = ReorderListContext.usePart("ReorderListMoveDown");
  const key = ItemContext.usePart("ReorderListMoveDown");

  return useRender({
    render,
    asChild,
    element: "button",
    props: api.getMoveDownProps({ key }),
    elementProps,
    children: children ?? drawing(api.getGlyphProps(), "M8 3v10M4 9l4 4 4-4"),
  });
}
