import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { Direction } from "../../types";
import type { NumberTickerGlyph } from "./number-ticker.format";

export type NumberTickerDirection = "up" | "down";

export interface NumberTickerMachineProps {
  readonly value: number;
  /** Default `"en-US"`. */
  readonly locale?: string | undefined;
  /** Passed to `Intl.NumberFormat`. */
  readonly formatOptions?: Intl.NumberFormatOptions | undefined;
  /** Makes the value a polite live region, read once it has rested 500 ms. Default false. */
  readonly announce?: boolean | undefined;
  readonly dir?: Direction | undefined;
}

export interface ResolvedNumberTickerMachineProps extends NumberTickerMachineProps {
  readonly locale: string;
  readonly formatOptions: Intl.NumberFormatOptions;
  readonly announce: boolean;
}

export interface NumberTickerSchema extends MachineSchema {
  state: "resting" | "changing";
  props: ResolvedNumberTickerMachineProps;
  context: {
    rested: number;
    immediate: boolean;
    direction: NumberTickerDirection | null;
  };
  refs: { value: number; format: string };
  event: { type: "PROPS.CHANGE" } | { type: "REST.ELAPSED" };
  action: "sync" | "rest";
  guard: "isAnnounced";
  effect: "waitRest";
}

export interface NumberTickerApi<T extends PropTypes = PropTypes> {
  readonly value: number;
  /** The formatted value the hidden text holds. */
  readonly text: string;
  readonly glyphs: readonly NumberTickerGlyph[];
  /** The localised characters of the ten cells, 0 to 9. */
  readonly cells: readonly string[];
  getRootProps(): T["element"];
  getVisualProps(): T["element"];
  getDigitProps(options: { readonly digit: number }): T["element"];
  getCellProps(): T["element"];
  getSymbolProps(): T["element"];
  getValueProps(): T["element"];
}
