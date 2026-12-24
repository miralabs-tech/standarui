export function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function clampTo(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Where `value` sits in `[min, max]`, from 0 to 100. */
export function positionPercent(value: number, min: number, max: number): number {
  // Halved first so a span wider than the largest double does not become Infinity.
  const span = max / 2 - min / 2;
  if (!(span > 0)) return 0;
  return clampTo(((value / 2 - min / 2) / span) * 100, 0, 100);
}

export function toPercent(value: number): string {
  return `${Math.round(value * 10000) / 10000}%`;
}

function niceStep(raw: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const nice = [1, 2, 2.5, 5].find((candidate) => normalized <= candidate + 1e-9) ?? 10;
  return nice * magnitude;
}

/** About `count` intervals of a round step, covering `[min, max]`. */
export function niceTicks(min: number, max: number, count = 3): number[] {
  const low = Number.isFinite(min) ? min : 0;
  const high = Number.isFinite(max) && max > low ? max : low + 1;
  const intervals = Number.isFinite(count) && count >= 1 ? Math.round(count) : 3;
  const step = niceStep(high / intervals - low / intervals);
  if (!Number.isFinite(step) || step <= 0) return [low, high];
  const start = Math.floor(low / step + 1e-9);
  const end = Math.ceil(high / step - 1e-9);
  const ticks: number[] = [];
  for (let i = start; i <= end; i += 1) ticks.push(Number((i * step).toPrecision(12)));
  return ticks;
}

export function createNumberFormat(
  locale: string,
  options: Intl.NumberFormatOptions,
): (value: number) => string {
  return new Intl.NumberFormat(locale, options).format;
}

/** `unit` and `short`, so no locale adds a conjunction between two readings. */
export function createListJoin(locale: string): (items: readonly string[]) => string {
  const list = new Intl.ListFormat(locale, { type: "unit", style: "short" });
  return (items) => list.format(items);
}
