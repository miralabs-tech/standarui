import * as skeleton from "@standarui/core/skeleton";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { Presence } from "../../presence";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type SkeletonApi = skeleton.SkeletonApi<ReactPropTypes>;

const SkeletonContext = createPartContext<SkeletonApi>("Skeleton");

export interface UseSkeletonProps extends skeleton.SkeletonMachineProps, MachineRuntimeProps {}

export function useSkeleton(props: UseSkeletonProps): SkeletonApi {
  return skeleton.connect(useMachine(skeleton.machine, props), normalizeProps);
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "loading",
  "delay",
  "minDuration",
  "label",
  "onVisibleChange",
] as const;

export interface SkeletonRootProps extends UseSkeletonProps, PartProps<"div", UseSkeletonProps> {}

export function SkeletonRoot(props: SkeletonRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useSkeleton(machineProps);

  return (
    <SkeletonContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </SkeletonContext.Provider>
  );
}

const PlaceholderElement: (props: PartProps<"div">) => ReactNode = createPart(SkeletonContext, {
  name: "SkeletonPlaceholder",
  element: "div",
  props: (api) => api.getPlaceholderProps(),
});

export type SkeletonPlaceholderProps = PartProps<"div">;

export function SkeletonPlaceholder(props: SkeletonPlaceholderProps): ReactNode {
  const api = SkeletonContext.usePart("SkeletonPlaceholder");

  return (
    <Presence present={api.busy} immediate={!api.placeholderShown}>
      <PlaceholderElement {...props} />
    </Presence>
  );
}

export interface SkeletonContentProps extends Omit<PartProps<"div">, "children" | "asChild"> {
  /** A function is only called once `ready`, when the data it reads exists. */
  readonly children?: ReactNode | (() => ReactNode);
}

function ContentElement(props: SkeletonContentProps & { readonly api: SkeletonApi }): ReactNode {
  const { api, render, children, ...elementProps } = props;

  return useRender({
    render,
    element: "div",
    props: api.getContentProps(),
    elementProps,
    children: typeof children === "function" ? children() : children,
  });
}

export function SkeletonContent(props: SkeletonContentProps): ReactNode {
  const api = SkeletonContext.usePart("SkeletonContent");

  return api.busy ? null : <ContentElement {...props} api={api} />;
}

export type SkeletonStatusProps = Omit<PartProps<"span">, "children" | "asChild">;

export function SkeletonStatus(props: SkeletonStatusProps): ReactNode {
  const { render, ...elementProps } = props;
  const api = SkeletonContext.usePart("SkeletonStatus");

  return useRender({
    render,
    element: "span",
    props: api.getStatusProps(),
    elementProps,
    children: api.announcement,
  });
}

export interface SkeletonBlockProps extends Omit<PartProps<"span">, "children" | "asChild"> {
  /** Default `"text"`. */
  readonly shape?: skeleton.SkeletonShape | undefined;
  /** Number of lines of a `text` block. Default 1. */
  readonly lines?: number | undefined;
}

export function SkeletonBlock(props: SkeletonBlockProps): ReactNode {
  const { shape = "text", lines = 1, render, ...elementProps } = props;
  const api = SkeletonContext.usePart("SkeletonBlock");
  const count = shape === "text" ? Math.max(1, Math.trunc(lines)) : 0;

  return useRender({
    render,
    element: "span",
    props: api.getBlockProps({ shape }),
    elementProps,
    children:
      count === 0
        ? undefined
        : Array.from({ length: count }, (_, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: identical decorative lines
            <span key={index} {...api.getLineProps({ index, lines: count })} />
          )),
  });
}
