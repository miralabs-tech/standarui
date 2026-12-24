export interface NumberTickerGlyph {
  /** Stable for a place, counted from the decimal point. */
  readonly key: string;
  readonly text: string;
  /** `null` for a character that is not a digit. */
  readonly digit: number | null;
}

const ROLLING = new Set(["integer", "fraction", "exponentInteger"]);

export function getDigitGlyphs(locale: string, options: Intl.NumberFormatOptions): string[] {
  const format = new Intl.NumberFormat(locale, {
    ...(options.numberingSystem === undefined ? {} : { numberingSystem: options.numberingSystem }),
    useGrouping: false,
  });
  return Array.from({ length: 10 }, (_, digit) => format.format(digit));
}

export function getNumberGlyphs(
  value: number,
  locale: string,
  options: Intl.NumberFormatOptions,
): NumberTickerGlyph[] {
  const digits = getDigitGlyphs(locale, options);
  const list = new Intl.NumberFormat(locale, options).formatToParts(value);
  const integers = list
    .filter((part) => part.type === "integer")
    .reduce((count, part) => count + [...part.value].length, 0);
  const glyphs: NumberTickerGlyph[] = [];
  const seen = new Map<string, number>();
  const next = (kind: string): number => {
    const at = seen.get(kind) ?? 0;
    seen.set(kind, at + 1);
    return at;
  };
  let left = integers;

  for (const part of list) {
    if (part.type === "group") {
      glyphs.push({ key: `group${left}`, text: part.value, digit: null });
      continue;
    }
    if (!ROLLING.has(part.type)) {
      glyphs.push({ key: `${part.type}${next(part.type)}`, text: part.value, digit: null });
      continue;
    }
    for (const text of part.value) {
      const digit = digits.indexOf(text);
      let key: string;
      if (part.type === "integer") key = `integer${--left}`;
      else key = `${part.type}${next(part.type)}`;
      glyphs.push({ key, text, digit: digit === -1 ? null : digit });
    }
  }
  return glyphs;
}
