/**
 * The palette in React, laid over a dialog the way the drawer is: a consumer writes
 * `<DialogContent render={<CommandPaletteContent/>}>` and the surface wears both parts.
 * The root renders no element and belongs inside `DialogPortal`, so it leaves with the
 * surface and the next opening starts from an empty query.
 */

import * as commandPalette from "@standarui/core/command-palette";
import { Fragment, type ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { useIntentScopeHost } from "../../nav";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";
import { useDialogContext } from "../dialog/dialog";

export type CommandPaletteApi = commandPalette.CommandPaletteApi<ReactPropTypes>;

export interface UseCommandPaletteProps
  extends commandPalette.CommandPaletteMachineProps,
    MachineRuntimeProps {}

interface CommandPaletteContextValue {
  readonly api: CommandPaletteApi;
}

const CommandPaletteContext = createPartContext<CommandPaletteContextValue>("CommandPalette");
const CommandPaletteGroupContext = createPartContext<string>("CommandPalette");

/** The palette on its own, for a surface that is not this library's dialog. */
export function useCommandPalette(props: UseCommandPaletteProps): CommandPaletteApi {
  const host = useIntentScopeHost();

  return commandPalette.connect(
    useMachine(commandPalette.machine, {
      ...props,
      intents: props.intents === undefined ? host : props.intents,
    }),
    normalizeProps,
  );
}

export function useCommandPaletteContext(): CommandPaletteApi {
  return CommandPaletteContext.usePart("CommandPaletteContext").api;
}

export interface CommandPaletteRootProps extends UseCommandPaletteProps {
  readonly children?: ReactNode;
}

export function CommandPaletteRoot(props: CommandPaletteRootProps): ReactNode {
  const { children, onSelect, onSecondarySelect, ...machineProps } = props;
  const dialog = useDialogContext();

  const closeThen =
    (select: UseCommandPaletteProps["onSelect"]) =>
    (details: commandPalette.CommandPaletteSelectDetails): void => {
      // The second half of a double click lands on a list that is already leaving.
      if (!dialog.open) return;
      dialog.setOpen(false);
      select?.(details);
    };

  const api = useCommandPalette({
    ...machineProps,
    onSelect: closeThen(onSelect),
    onSecondarySelect: closeThen(onSecondarySelect),
  });

  return (
    <CommandPaletteContext.Provider value={{ api }}>{children}</CommandPaletteContext.Provider>
  );
}

export const CommandPaletteContent: (props: PartProps<"div">) => ReactNode = createPart(
  CommandPaletteContext,
  {
    name: "CommandPaletteContent",
    element: "div",
    props: (context) => context.api.getContentProps(),
  },
);

export const CommandPaletteControl: (props: PartProps<"input">) => ReactNode = createPart(
  CommandPaletteContext,
  {
    name: "CommandPaletteControl",
    element: "input",
    props: (context) => context.api.getControlProps(),
  },
);

const SCROLL_EDGE_UP = <div data-scroll-edge="up" aria-hidden="true" />;
const SCROLL_EDGE_DOWN = <div data-scroll-edge="down" aria-hidden="true" />;

export function CommandPaletteList(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const { api } = CommandPaletteContext.usePart("CommandPaletteList");

  return useRender({
    render,
    asChild,
    element: "div",
    props: api.getListProps(),
    elementProps,
    children: (
      <>
        {SCROLL_EDGE_UP}
        {children}
        {SCROLL_EDGE_DOWN}
      </>
    ),
  });
}

export interface CommandPaletteItemsProps {
  readonly children: (entry: commandPalette.CommandPaletteApi["entries"][number]) => ReactNode;
}

export function CommandPaletteItems(props: CommandPaletteItemsProps): ReactNode {
  const { api } = CommandPaletteContext.usePart("CommandPaletteItems");

  return api.entries.map((entry) => (
    <Fragment key={"options" in entry ? `group:${entry.id}` : entry.value}>
      {props.children(entry)}
    </Fragment>
  ));
}

export interface CommandPaletteItemGroupProps
  extends commandPalette.CommandPaletteItemGroupProps,
    PartProps<"div", commandPalette.CommandPaletteItemGroupProps> {}

export function CommandPaletteItemGroup(props: CommandPaletteItemGroupProps): ReactNode {
  const { id, render, asChild, children, ...elementProps } = props;
  const { api } = CommandPaletteContext.usePart("CommandPaletteItemGroup");

  return (
    <CommandPaletteGroupContext.Provider value={id}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getItemGroupProps({ id }),
        elementProps,
        children,
      })}
    </CommandPaletteGroupContext.Provider>
  );
}

export function CommandPaletteItemGroupLabel(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const { api } = CommandPaletteContext.usePart("CommandPaletteItemGroupLabel");
  const id = CommandPaletteGroupContext.usePart("CommandPaletteItemGroupLabel");

  return useRender({
    render,
    asChild,
    element: "div",
    props: api.getItemGroupLabelProps({ id }),
    elementProps,
    children,
  });
}

export interface CommandPaletteItemProps
  extends commandPalette.CommandPaletteItemProps,
    PartProps<"div", commandPalette.CommandPaletteItemProps> {}

export function CommandPaletteItem(props: CommandPaletteItemProps): ReactNode {
  const { value, render, asChild, children, ...elementProps } = props;
  const { api } = CommandPaletteContext.usePart("CommandPaletteItem");

  return useRender({
    render,
    asChild,
    element: "div",
    props: api.getItemProps({ value }),
    elementProps,
    children,
  });
}

export const CommandPaletteItemText: (props: PartProps<"span">) => ReactNode = createPart(
  CommandPaletteContext,
  {
    name: "CommandPaletteItemText",
    element: "span",
    props: (context) => context.api.getItemTextProps(),
  },
);

/** Drawn once the search is over: "no results" is not known before. */
export function CommandPaletteEmpty(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const { api } = CommandPaletteContext.usePart("CommandPaletteEmpty");

  const element = useRender({
    render,
    asChild,
    element: "div",
    props: api.getEmptyProps(),
    elementProps,
    children,
  });

  return api.count > 0 || api.busy ? null : element;
}

export const CommandPaletteFooter: (props: PartProps<"div">) => ReactNode = createPart(
  CommandPaletteContext,
  {
    name: "CommandPaletteFooter",
    element: "div",
    props: (context) => context.api.getFooterProps(),
  },
);
