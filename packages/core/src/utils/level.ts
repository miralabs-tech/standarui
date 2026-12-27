export function clampLevel(value: number, min: number, max: number): number {
  return Number.isNaN(value) ? min : Math.min(Math.max(value, min), max);
}

export function levelPercent(value: number, min: number, max: number): number {
  if (max <= min) return 100;
  return ((clampLevel(value, min, max) - min) / (max - min)) * 100;
}

/** A percent format reads the level, any other format reads the value itself. */
export function formatLevel(
  value: number,
  min: number,
  max: number,
  locale: string,
  options: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(locale, options).format(
    options.style === "percent" ? levelPercent(value, min, max) / 100 : clampLevel(value, min, max),
  );
}
