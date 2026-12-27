export interface NumberStepOptions {
  readonly step: number;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
}

const NOISE = /[\s\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const SAMPLES = [-1234567.5, -1, 0, 0.5, 1, 2, 3, 11, 100, 1234567.5];
const AFFIXES: ReadonlySet<string> = new Set(["currency", "unit", "literal", "percentSign"]);

const ARABIC_DIGITS = /[\u0660-\u0669\u06f0-\u06f9]/g;
const FULL_WIDTH = /[\uff01-\uff5e]/g;

// Not NFKC: it would read the superscript two of a French keyboard as a digit.
const clean = (text: string): string =>
  text
    .replace(FULL_WIDTH, (glyph) => String.fromCharCode(glyph.charCodeAt(0) - 0xfee0))
    .replace(NOISE, "");

export function formatNumber(
  value: number,
  locale: string,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(locale, options).format(value);
}

function readSigns(locale: string, options: Intl.NumberFormatOptions) {
  const numbering =
    options.numberingSystem === undefined ? {} : { numberingSystem: options.numberingSystem };
  const plain = new Intl.NumberFormat(locale, { ...numbering, useGrouping: true });
  const format = new Intl.NumberFormat(locale, options);
  const parts = SAMPLES.flatMap((sample) => format.formatToParts(sample));
  const all = [...parts, ...plain.formatToParts(-1234567.5)];
  const sign = (type: Intl.NumberFormatPartTypes, fallback: string): string =>
    clean(all.find((part) => part.type === type)?.value ?? fallback);
  const digit = new Intl.NumberFormat(locale, { ...numbering, useGrouping: false });

  return {
    group: sign("group", ""),
    decimal: sign("decimal", "."),
    minus: sign("minusSign", "-"),
    digits: Array.from({ length: 10 }, (_, value) => clean(digit.format(value))),
    affixes: [
      ...new Set(parts.filter((part) => AFFIXES.has(part.type)).map((part) => clean(part.value))),
    ]
      .filter((affix) => affix !== "")
      .sort((a, b) => b.length - a.length),
    // Accounting formats write a negative amount in parentheses, with no minus sign.
    parenthesised: format.format(-1).includes("("),
  };
}

/** `null` is an empty text, `undefined` a text that is not a number. */
export function parseNumber(
  text: string,
  locale: string,
  options: Intl.NumberFormatOptions = {},
): number | null | undefined {
  let rest = clean(text);
  if (rest === "") return null;

  const signs = readSigns(locale, options);
  const { group, decimal } = signs;
  let negative = false;
  if (signs.parenthesised && rest.startsWith("(") && rest.endsWith(")")) {
    negative = true;
    rest = rest.slice(1, -1);
  }
  const percent = options.style === "percent";
  const affixes = percent ? [...signs.affixes, "%", "٪"] : signs.affixes;
  for (const affix of affixes) rest = rest.replaceAll(affix, "");
  rest = rest.replaceAll(signs.minus, "-").replaceAll("−", "-").replace(/^\+/, "");
  signs.digits.forEach((glyph, digit) => {
    rest = rest.replaceAll(glyph, String(digit));
  });

  rest = rest.replace(ARABIC_DIGITS, (glyph) => String(glyph.charCodeAt(0) & 0xf));

  if (decimal === "," && group !== ".") rest = rest.replaceAll(".", ",");
  if (group !== "" && !rest.includes(decimal)) {
    const pieces = rest.split(group);
    if (pieces.length === 2 && !/^\d{3}$/.test(pieces[1] as string)) rest = pieces.join(decimal);
  }
  if (group !== "") rest = rest.replaceAll(group, "");
  rest = rest.replace(decimal, ".");

  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(rest)) return undefined;
  const scaled = Number(percent ? `${rest}e-2` : rest);
  if (!Number.isFinite(scaled)) return undefined;
  const value = negative ? -scaled : scaled;
  return value === 0 ? 0 : value;
}

export function clampValue(value: number, min?: number, max?: number): number {
  if (min !== undefined && value < min) return min;
  if (max !== undefined && value > max) return max;
  return value;
}

function decimalsOf(value: number): number {
  const [mantissa = "", exponent = "0"] = String(value).split("e");
  const fraction = mantissa.split(".")[1]?.length ?? 0;
  return Math.min(100, Math.max(0, fraction - Number(exponent)));
}

export function stepValue(
  value: number | null,
  direction: 1 | -1,
  { step, min, max }: NumberStepOptions,
): number {
  if (value === null) return clampValue((direction > 0 ? min : max) ?? 0, min, max);
  const origin = min ?? 0;
  const position = (value - origin) / step;
  // A value already on the grid must not be taken for one a hair below it.
  const slack = Math.max(1, Math.abs(position)) * 1e-9;
  const index = direction > 0 ? Math.floor(position + slack) + 1 : Math.ceil(position - slack) - 1;
  const next = origin + index * step;
  const rounded = Number(next.toFixed(Math.max(decimalsOf(step), decimalsOf(origin))));
  return clampValue(rounded === 0 ? 0 : rounded, min, max);
}
