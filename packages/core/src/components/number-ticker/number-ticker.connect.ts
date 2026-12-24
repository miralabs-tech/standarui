import { getVisuallyHiddenProps } from "../../a11y/visually-hidden";
import { dataAttr } from "../../dom/attrs";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { parts } from "./number-ticker.anatomy";
import { getRootId } from "./number-ticker.dom";
import { getDigitGlyphs, getNumberGlyphs } from "./number-ticker.format";
import type { NumberTickerApi, NumberTickerSchema } from "./number-ticker.types";

export function connect<T extends PropTypes>(
  service: Service<NumberTickerSchema>,
  normalize: NormalizeProps<T>,
): NumberTickerApi<T> {
  const { context, prop, scope } = service;

  const value = prop("value");
  const locale = prop("locale");
  const options = prop("formatOptions");
  const announce = prop("announce");
  const format = new Intl.NumberFormat(locale, options);
  const text = format.format(announce ? context.get("rested") : value);

  return {
    value,
    text,
    glyphs: getNumberGlyphs(value, locale, options),
    cells: getDigitGlyphs(locale, options),

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        id: getRootId(scope),
        dir: prop("dir"),
        "data-direction": context.get("direction") ?? undefined,
        "data-immediate": dataAttr(context.get("immediate")),
      }),

    getVisualProps: (): T["element"] =>
      normalize.element({ ...parts.visual.attrs, "aria-hidden": "true", dir: "ltr" }),

    getDigitProps: ({ digit }): T["element"] =>
      normalize.element({
        ...parts.digit.attrs,
        "data-value": String(digit),
        style: { "--sui-number-ticker-digit": String(digit) },
      }),

    getCellProps: (): T["element"] => normalize.element({ ...parts.cell.attrs }),

    getSymbolProps: (): T["element"] => normalize.element({ ...parts.symbol.attrs }),

    getValueProps: (): T["element"] =>
      normalize.element({
        ...parts.value.attrs,
        ...getVisuallyHiddenProps(),
        "aria-live": announce ? "polite" : undefined,
        "aria-atomic": announce ? "true" : undefined,
      }),
  };
}
