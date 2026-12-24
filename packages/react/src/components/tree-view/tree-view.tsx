import { getTreeRows, type Service, type TreeRow } from "@standarui/core";
import * as treeView from "@standarui/core/tree-view";
import { Fragment, type ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { useIntentScopeHost } from "../../nav";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type TreeViewApi = treeView.TreeViewApi<ReactPropTypes>;

export interface UseTreeViewProps extends treeView.TreeViewMachineProps, MachineRuntimeProps {}

const TreeViewContext = createPartContext<TreeViewApi>("TreeView");
const TreeViewItemContext = createPartContext<treeView.TreeViewItemIndicatorProps>("TreeView");

function useTreeViewService(props: UseTreeViewProps): Service<treeView.TreeViewSchema> {
  const host = useIntentScopeHost();

  return useMachine(treeView.machine, {
    ...props,
    // `??` would override an explicit `null`, which opts out of the gamepad.
    intents: props.intents === undefined ? host : props.intents,
  });
}

export function useTreeView(props: UseTreeViewProps): TreeViewApi {
  return treeView.connect(useTreeViewService(props), normalizeProps);
}

export function useTreeViewContext(): TreeViewApi {
  return TreeViewContext.usePart("TreeViewContext");
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "label",
  "selectionMode",
  "selectOnHighlight",
  "typeahead",
  "disabled",
  "intents",
  "value",
  "defaultValue",
  "onValueChange",
  "expanded",
  "defaultExpanded",
  "onExpandedChange",
  "onHighlightChange",
  "onAction",
] as const;

export interface TreeViewRootProps extends UseTreeViewProps, PartProps<"div", UseTreeViewProps> {}

export function TreeViewRoot(props: TreeViewRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useTreeView(machineProps);

  return (
    <TreeViewContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </TreeViewContext.Provider>
  );
}

export const TreeViewLabel: (props: PartProps<"span">) => ReactNode = createPart(TreeViewContext, {
  name: "TreeViewLabel",
  element: "span",
  props: (api) => api.getLabelProps(),
});

const SCROLL_EDGES = {
  up: <div data-scroll-edge="up" aria-hidden="true" />,
  down: <div data-scroll-edge="down" aria-hidden="true" />,
};

export function TreeViewContent(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = TreeViewContext.usePart("TreeViewContent");

  return useRender({
    render,
    asChild,
    element: "div",
    props: api.getContentProps(),
    elementProps,
    children: (
      <>
        {SCROLL_EDGES.up}
        {children}
        {SCROLL_EDGES.down}
      </>
    ),
  });
}

export interface TreeViewItemsProps<
  Node extends { readonly value: string; readonly children?: readonly Node[] | undefined },
> {
  readonly items: readonly Node[];
  readonly children: (row: TreeRow<Node>) => ReactNode;
}

/** The visible rows of `items`, one keyed fragment each. */
export function TreeViewItems<
  Node extends { readonly value: string; readonly children?: readonly Node[] | undefined },
>(props: TreeViewItemsProps<Node>): ReactNode {
  const api = TreeViewContext.usePart("TreeViewItems");

  return getTreeRows(props.items, api.expanded).map((row) => (
    <Fragment key={row.value}>{props.children(row)}</Fragment>
  ));
}

export interface TreeViewItemProps
  extends treeView.TreeViewItemProps,
    PartProps<"div", treeView.TreeViewItemProps> {}

export function TreeViewItem(props: TreeViewItemProps): ReactNode {
  const [item, rest] = splitProps(props, [
    "value",
    "label",
    "disabled",
    "level",
    "position",
    "size",
    "expanded",
    "busy",
    "note",
  ]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = TreeViewContext.usePart("TreeViewItem");

  return (
    <TreeViewItemContext.Provider value={{ expanded: item.expanded }}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getItemProps(item),
        elementProps,
        children,
      })}
    </TreeViewItemContext.Provider>
  );
}

export function TreeViewItemIndicator(props: PartProps<"span">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = TreeViewContext.usePart("TreeViewItemIndicator");
  const item = TreeViewItemContext.usePart("TreeViewItemIndicator");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getItemIndicatorProps(item),
    elementProps,
    children,
  });
}

export const TreeViewItemText: (props: PartProps<"span">) => ReactNode = createPart(
  TreeViewContext,
  {
    name: "TreeViewItemText",
    element: "span",
    props: (api) => api.getItemTextProps(),
  },
);

export interface TreeViewNoteProps
  extends treeView.TreeViewNoteProps,
    PartProps<"div", treeView.TreeViewNoteProps> {}

export function TreeViewNote(props: TreeViewNoteProps): ReactNode {
  const [note, rest] = splitProps(props, ["value", "level"]);
  const { render, asChild, children, ...elementProps } = rest;
  const api = TreeViewContext.usePart("TreeViewNote");

  return useRender({
    render,
    asChild,
    element: "div",
    props: api.getNoteProps(note),
    elementProps,
    children,
  });
}
