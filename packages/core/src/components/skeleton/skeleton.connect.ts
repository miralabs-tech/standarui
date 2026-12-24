import { getVisuallyHiddenProps } from "../../a11y/visually-hidden";
import { dataAttr } from "../../dom/attrs";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { parts } from "./skeleton.anatomy";
import { getRootId } from "./skeleton.dom";
import type {
  SkeletonApi,
  SkeletonBlockOptions,
  SkeletonLineOptions,
  SkeletonSchema,
} from "./skeleton.types";

export function connect<T extends PropTypes>(
  service: Service<SkeletonSchema>,
  normalize: NormalizeProps<T>,
): SkeletonApi<T> {
  const { state, prop, scope } = service;

  const status = state.get();
  const busy = status !== "ready";
  const visible = status === "visible" || status === "settling";
  const previous = state.previous();
  const placeholderShown =
    visible || (!busy && (previous === "visible" || previous === "settling"));
  const announcement = visible ? (prop("label") ?? "") : "";

  return {
    status,
    visible,
    busy,
    placeholderShown,
    announcement,

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        id: getRootId(scope),
        dir: prop("dir"),
        "data-state": status,
        "aria-busy": busy ? "true" : undefined,
      }),

    getPlaceholderProps: (): T["element"] =>
      normalize.element({
        ...parts.placeholder.attrs,
        "aria-hidden": "true",
        "data-state": status,
        style: status === "pending" ? { visibility: "hidden" } : undefined,
      }),

    getStatusProps: (): T["element"] =>
      normalize.element({
        ...parts.status.attrs,
        ...getVisuallyHiddenProps(),
        role: "status",
        "data-state": status,
      }),

    getContentProps: (): T["element"] =>
      normalize.element({ ...parts.content.attrs, "data-state": status }),

    getBlockProps: (options?: SkeletonBlockOptions): T["element"] =>
      normalize.element({ ...parts.block.attrs, "data-shape": options?.shape ?? "text" }),

    getLineProps: ({ index, lines }: SkeletonLineOptions): T["element"] =>
      normalize.element({
        ...parts.line.attrs,
        "data-last": dataAttr(lines > 1 && index === lines - 1),
      }),
  };
}
