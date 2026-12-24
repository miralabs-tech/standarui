import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Direction } from "../../types";
import { clampLevel, formatLevel, levelPercent } from "../../utils/level";

export type IconFillPart = "root" | "outline" | "fill";

export const anatomy: Anatomy<IconFillPart> = createAnatomy("icon-fill").parts(
  "root",
  "outline",
  "fill",
);

export const parts: Record<IconFillPart, AnatomyPart> = anatomy.build();

export interface IconFillCssVars {
  // --- written ---
  /** How much of the filled drawing is uncovered. */
  "--sui-icon-fill": "<percentage>";
}

export interface IconFillMachineProps {
  readonly value: number;
  /** The accessible name of the meter. */
  readonly label: string;
  /** Default 0. */
  readonly min?: number | undefined;
  /** Default 1. */
  readonly max?: number | undefined;
  /** Default `"en-US"`. */
  readonly locale?: string | undefined;
  /** Passed to `Intl.NumberFormat` for the value text. Percent by default. */
  readonly formatOptions?: Intl.NumberFormatOptions | undefined;
  readonly dir?: Direction | undefined;
}

export interface IconFillApi<T extends PropTypes = PropTypes> {
  readonly percent: number;
  readonly valueAsText: string;
  getRootProps(): T["element"];
  getOutlineProps(): T["element"];
  getFillProps(): T["element"];
}

export function connect<T extends PropTypes>(
  props: IconFillMachineProps,
  normalize: NormalizeProps<T>,
): IconFillApi<T> {
  const { min = 0, max = 1, locale = "en-US", formatOptions = { style: "percent" } } = props;
  const value = clampLevel(props.value ?? min, min, max);
  const percent = levelPercent(value, min, max);
  const valueAsText = formatLevel(value, min, max, locale, formatOptions);

  return {
    percent,
    valueAsText,

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        role: "meter",
        dir: props.dir,
        "aria-label": props.label,
        "aria-valuemin": min,
        "aria-valuemax": max,
        "aria-valuenow": value,
        "aria-valuetext": valueAsText,
        style: { "--sui-icon-fill": `${percent}%` },
      }),

    getOutlineProps: (): T["element"] =>
      normalize.element({ ...parts.outline.attrs, "aria-hidden": "true" }),

    getFillProps: (): T["element"] =>
      normalize.element({ ...parts.fill.attrs, "aria-hidden": "true" }),
  };
}
