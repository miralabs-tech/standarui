import { ariaAttr } from "../../dom/attrs";
import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";

export type CheckMarkPart = "root" | "path";

export const anatomy: Anatomy<CheckMarkPart> = createAnatomy("check-mark").parts("root", "path");

export const parts: Record<CheckMarkPart, AnatomyPart> = anatomy.build();

export type CheckMarkState = "drawn" | "blank";

export interface CheckMarkMachineProps {
  /** Whether the check is drawn. */
  readonly drawn?: boolean | undefined;
  /** Names the mark as an image. Without it the mark is hidden from assistive technology. */
  readonly label?: string | undefined;
}

export interface CheckMarkApi<T extends PropTypes = PropTypes> {
  readonly state: CheckMarkState;
  getRootProps(): T["svg"];
  getPathProps(): T["path"];
}

export function connect<T extends PropTypes>(
  props: CheckMarkMachineProps,
  normalize: NormalizeProps<T>,
): CheckMarkApi<T> {
  const state: CheckMarkState = props.drawn === true ? "drawn" : "blank";
  const named = props.label !== undefined;

  return {
    state,
    getRootProps: (): T["svg"] =>
      normalize.svg({
        ...parts.root.attrs,
        viewBox: "0 0 24 24",
        width: "1em",
        height: "1em",
        fill: "none",
        focusable: false,
        role: named ? "img" : undefined,
        "aria-label": props.label,
        "aria-hidden": ariaAttr(!named),
        "data-state": state,
      }),
    getPathProps: (): T["path"] =>
      normalize.path({
        ...parts.path.attrs,
        d: "M5 12.5l4.5 4.5L19 7.5",
        pathLength: 1,
        stroke: "currentColor",
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "data-state": state,
      }),
  };
}
