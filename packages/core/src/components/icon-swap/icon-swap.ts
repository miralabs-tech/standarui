import { dataAttr } from "../../dom/attrs";
import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";

export type IconSwapPart = "root" | "from" | "to";

export const anatomy: Anatomy<IconSwapPart> = createAnatomy("icon-swap").parts(
  "root",
  "from",
  "to",
);

export const parts: Record<IconSwapPart, AnatomyPart> = anatomy.build();

export type IconSwapState = "from" | "to";

export interface IconSwapMachineProps {
  /** Shows the `to` icon instead of the `from` one. */
  readonly swapped?: boolean | undefined;
}

export interface IconSwapApi<T extends PropTypes = PropTypes> {
  readonly state: IconSwapState;
  getRootProps(): T["element"];
  getFromProps(): T["element"];
  getToProps(): T["element"];
}

export function connect<T extends PropTypes>(
  props: IconSwapMachineProps,
  normalize: NormalizeProps<T>,
): IconSwapApi<T> {
  const state: IconSwapState = props.swapped === true ? "to" : "from";

  const icon = (name: IconSwapState): T["element"] =>
    normalize.element({
      ...parts[name].attrs,
      "aria-hidden": "true",
      "data-active": dataAttr(state === name),
    });

  return {
    state,
    getRootProps: (): T["element"] =>
      normalize.element({ ...parts.root.attrs, "aria-hidden": "true", "data-state": state }),
    getFromProps: (): T["element"] => icon("from"),
    getToProps: (): T["element"] => icon("to"),
  };
}
