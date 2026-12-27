import * as combobox from "@standarui/core/combobox";
import { Fragment, type ReactNode, type Ref, useMemo } from "react";
import { composeRefs } from "../../compose-refs";
import { createPart, type PartProps } from "../../create-part";
import { useEnvironment } from "../../environment";
import { inheritFromField, useFieldContext } from "../../field-context";
import { LayerProvider, useParentLayerId } from "../../layer-context";
import { useIntentScopeHost } from "../../nav";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { Portal, type PortalProps } from "../../portal";
import { type PresenceApi, usePresence } from "../../presence";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type ComboboxApi = combobox.ComboboxApi<ReactPropTypes>;

export interface UseComboboxProps extends combobox.ComboboxMachineProps, MachineRuntimeProps {}

interface ComboboxContextValue {
  readonly api: ComboboxApi;
  readonly presence: PresenceApi;
}

const ComboboxContext = createPartContext<ComboboxContextValue>("Combobox");
const ComboboxItemContext = createPartContext<string>("Combobox");
const ComboboxGroupContext = createPartContext<string>("Combobox");

export function useCombobox(props: UseComboboxProps): ComboboxApi {
  const host = useIntentScopeHost();
  const parentLayerId = useParentLayerId();

  return combobox.connect(
    useMachine(combobox.machine, {
      ...props,
      intents: props.intents === undefined ? host : props.intents,
      parentId: props.parentId ?? parentLayerId,
    }),
    normalizeProps,
  );
}

export function useComboboxContext(): ComboboxApi {
  return ComboboxContext.usePart("ComboboxContext").api;
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "options",
  "filter",
  "onQueryChange",
  "busy",
  "value",
  "defaultValue",
  "onValueChange",
  "valueLabel",
  "allowCustomValue",
  "open",
  "defaultOpen",
  "onOpenChange",
  "placement",
  "gap",
  "offset",
  "flip",
  "shift",
  "padding",
  "matchWidth",
  "strategy",
  "boundary",
  "dir",
  "loopFocus",
  "label",
  "placeholder",
  "describedBy",
  "getResultsText",
  "name",
  "form",
  "required",
  "invalid",
  "disabled",
  "readOnly",
  "parentId",
  "intents",
] as const;

export interface ComboboxRootProps extends UseComboboxProps, PartProps<"div", UseComboboxProps> {}

export function ComboboxRoot(props: ComboboxRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const field = useFieldContext();

  const api = useCombobox({
    ...inheritFromField(machineProps, field),
    ids: { control: field?.controlProps.id, ...machineProps.ids },
  });
  const { motion } = useEnvironment();
  const presence = usePresence({ present: api.open, immediate: motion === "none" });

  return (
    <LayerProvider layerId={api.contentId}>
      <ComboboxContext.Provider value={{ api, presence }}>
        {useRender({
          render,
          asChild,
          element: "div",
          props: api.getRootProps(),
          elementProps,
          children,
        })}
      </ComboboxContext.Provider>
    </LayerProvider>
  );
}

export const ComboboxControl: (props: PartProps<"input">) => ReactNode = createPart(
  ComboboxContext,
  {
    name: "ComboboxControl",
    element: "input",
    props: (context) => context.api.getControlProps(),
  },
);

function drawing(glyph: object, path: string): ReactNode {
  return (
    <svg {...glyph} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function ComboboxTrigger(props: PartProps<"button">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const { api } = ComboboxContext.usePart("ComboboxTrigger");

  return useRender({
    render,
    asChild,
    element: "button",
    props: api.getTriggerProps(),
    elementProps,
    children: children ?? drawing(api.getGlyphProps(), "M4 6l4 4 4-4"),
  });
}

export const ComboboxHiddenInput: (props: PartProps<"input">) => ReactNode = createPart(
  ComboboxContext,
  {
    name: "ComboboxHiddenInput",
    element: "input",
    props: (context) => context.api.getHiddenInputProps(),
  },
);

/** Read off the machine while opening: the open state's effects look these nodes up by id. */
function isMounted({ api, presence }: ComboboxContextValue): boolean {
  return api.open || presence.present;
}

export interface ComboboxPortalProps extends Omit<PortalProps, "children"> {
  readonly children?: ReactNode;
}

export function ComboboxPortal(props: ComboboxPortalProps): ReactNode {
  const { children, ...portalProps } = props;
  const context = ComboboxContext.usePart("ComboboxPortal");

  if (!isMounted(context)) return null;
  return <Portal {...portalProps}>{children}</Portal>;
}

export function ComboboxPositioner(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const context = ComboboxContext.usePart("ComboboxPositioner");

  const element = useRender({
    render,
    asChild,
    element: "div",
    props: context.api.getPositionerProps(),
    elementProps,
    children,
  });

  return isMounted(context) ? element : null;
}

export function ComboboxContent(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ref, ...elementProps } = props;
  const context = ComboboxContext.usePart("ComboboxContent");
  const consumer: Ref<HTMLElement> | undefined = ref;
  const composed = useMemo(
    () => composeRefs(context.presence.ref, consumer),
    [context.presence.ref, consumer],
  );

  const element = useRender({
    render,
    asChild,
    element: "div",
    props: context.api.getContentProps(),
    elementProps: { ...elementProps, ref: composed },
    children,
  });

  return isMounted(context) ? element : null;
}

const SCROLL_EDGE_UP = <div data-scroll-edge="up" aria-hidden="true" />;
const SCROLL_EDGE_DOWN = <div data-scroll-edge="down" aria-hidden="true" />;

export function ComboboxList(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const { api } = ComboboxContext.usePart("ComboboxList");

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

export interface ComboboxItemsProps {
  readonly children: (entry: combobox.ComboboxApi["entries"][number]) => ReactNode;
}

export function ComboboxItems(props: ComboboxItemsProps): ReactNode {
  const { api } = ComboboxContext.usePart("ComboboxItems");

  return api.entries.map((entry) => (
    <Fragment key={"options" in entry ? `group:${entry.id}` : entry.value}>
      {props.children(entry)}
    </Fragment>
  ));
}

export interface ComboboxItemGroupProps
  extends combobox.ComboboxItemGroupProps,
    PartProps<"div", combobox.ComboboxItemGroupProps> {}

export function ComboboxItemGroup(props: ComboboxItemGroupProps): ReactNode {
  const { id, render, asChild, children, ...elementProps } = props;
  const { api } = ComboboxContext.usePart("ComboboxItemGroup");

  return (
    <ComboboxGroupContext.Provider value={id}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getItemGroupProps({ id }),
        elementProps,
        children,
      })}
    </ComboboxGroupContext.Provider>
  );
}

export function ComboboxItemGroupLabel(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const { api } = ComboboxContext.usePart("ComboboxItemGroupLabel");
  const id = ComboboxGroupContext.usePart("ComboboxItemGroupLabel");

  return useRender({
    render,
    asChild,
    element: "div",
    props: api.getItemGroupLabelProps({ id }),
    elementProps,
    children,
  });
}

export interface ComboboxItemProps
  extends combobox.ComboboxItemProps,
    PartProps<"div", combobox.ComboboxItemProps> {}

export function ComboboxItem(props: ComboboxItemProps): ReactNode {
  const { value, render, asChild, children, ...elementProps } = props;
  const { api } = ComboboxContext.usePart("ComboboxItem");

  return (
    <ComboboxItemContext.Provider value={value}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getItemProps({ value }),
        elementProps,
        children,
      })}
    </ComboboxItemContext.Provider>
  );
}

export function ComboboxItemIndicator(props: PartProps<"span">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const { api } = ComboboxContext.usePart("ComboboxItemIndicator");
  const value = ComboboxItemContext.usePart("ComboboxItemIndicator");

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getItemIndicatorProps({ value }),
    elementProps,
    children,
  });
}

export const ComboboxItemText: (props: PartProps<"span">) => ReactNode = createPart(
  ComboboxContext,
  {
    name: "ComboboxItemText",
    element: "span",
    props: (context) => context.api.getItemTextProps(),
  },
);

export function ComboboxEmpty(props: PartProps<"div">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const { api } = ComboboxContext.usePart("ComboboxEmpty");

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
