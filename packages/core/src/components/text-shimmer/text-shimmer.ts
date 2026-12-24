import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";

export type TextShimmerPart = "root";

export const anatomy: Anatomy<TextShimmerPart> = createAnatomy("text-shimmer").parts("root");

export const parts: Record<TextShimmerPart, AnatomyPart> = anatomy.build();

/** WCAG 2.2.2: longer automatic motion needs a way to stop it. */
export const DEFAULT_PAUSE_AFTER = 5000;

export interface TextShimmerMachineProps {
  /** Turning it off and on again restarts the shimmer. */
  readonly active?: boolean | undefined;
  /** Milliseconds before the shimmer stops itself, 5000 by default. `null` when the app has its own pause. */
  readonly pauseAfter?: number | null | undefined;
}

export type TextShimmerState = "active" | "still";

export interface TextShimmerApi<T extends PropTypes = PropTypes> {
  readonly state: TextShimmerState;
  getRootProps(): T["element"];
}

export function connect<T extends PropTypes>(
  props: TextShimmerMachineProps,
  normalize: NormalizeProps<T>,
  paused = false,
): TextShimmerApi<T> {
  const state = props.active === true && !paused ? "active" : "still";
  return {
    state,
    getRootProps: (): T["element"] =>
      normalize.element({ ...parts.root.attrs, "data-state": state }),
  };
}
