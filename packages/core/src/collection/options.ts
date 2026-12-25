/**
 * Options held as data rather than read from the DOM: a filter hides some of them,
 * and a hidden option still has a label, a place in the count and a text to match.
 */

import { getNextIndex } from "../focus/roving-focus";

export interface OptionItem {
  readonly value: string;
  readonly label: string;
  /** Read by the filter, never shown. */
  readonly keywords?: readonly string[] | undefined;
  readonly disabled?: boolean | undefined;
}

export interface OptionGroup<Option extends OptionItem = OptionItem> {
  readonly id: string;
  readonly label: string;
  readonly options: readonly Option[];
}

export type OptionEntry<Option extends OptionItem = OptionItem> = Option | OptionGroup<Option>;

export function isOptionGroup<Option extends OptionItem>(
  entry: OptionEntry<Option>,
): entry is OptionGroup<Option> {
  return "options" in entry;
}

/** Lower case, without accents: "Cœur brûlé" and "coeur brule" fold to the same text. */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replaceAll("œ", "oe")
    .replaceAll("æ", "ae");
}

/** Every word of the query, in any order, in the label or the keywords. */
export function createOptionMatcher(query: string): (option: OptionItem) => boolean {
  const words = foldText(query)
    .split(/\s+/)
    .filter((word) => word !== "");

  return (option) => {
    const text = foldText([option.label, ...(option.keywords ?? [])].join("\n"));
    return words.every((word) => text.includes(word));
  };
}

/** A group stays while one of its options does. */
export function filterEntries<Option extends OptionItem>(
  entries: readonly OptionEntry<Option>[],
  matches: (option: Option) => boolean,
): readonly OptionEntry<Option>[] {
  const kept: OptionEntry<Option>[] = [];
  for (const entry of entries) {
    if (!isOptionGroup(entry)) {
      if (matches(entry)) kept.push(entry);
      continue;
    }
    const options = entry.options.filter(matches);
    if (options.length > 0) kept.push({ ...entry, options });
  }
  return kept;
}

/** Without a `filter` the built-in one runs; `null` hands the entries back as given. */
export function searchEntries<Option extends OptionItem>(
  entries: readonly OptionEntry<Option>[],
  query: string,
  filter: ((option: Option, query: string) => boolean) | null | undefined,
): readonly OptionEntry<Option>[] {
  if (filter === null || query.trim() === "") return entries;
  return filterEntries(
    entries,
    filter === undefined ? createOptionMatcher(query) : (option) => filter(option, query),
  );
}

export function flattenEntries<Option extends OptionItem>(
  entries: readonly OptionEntry<Option>[],
): readonly Option[] {
  return entries.flatMap((entry) => (isOptionGroup(entry) ? entry.options : [entry]));
}

export function getEnabledOptions<Option extends OptionItem>(
  entries: readonly OptionEntry<Option>[],
): readonly Option[] {
  return flattenEntries(entries).filter((option) => option.disabled !== true);
}

export type OptionMove = "next" | "prev" | "pageDown" | "pageUp";

/** A key, or the gamepad intent it is the twin of. */
export function getOptionMove(input: string): OptionMove | null {
  switch (input) {
    case "ArrowDown":
    case "moveDown":
      return "next";
    case "ArrowUp":
    case "moveUp":
      return "prev";
    case "PageDown":
    case "pageDown":
      return "pageDown";
    case "PageUp":
    case "pageUp":
      return "pageUp";
    default:
      return null;
  }
}

const PAGE_SIZE = 10;

export function moveOption<Option extends OptionItem>(
  options: readonly Option[],
  current: Option | null,
  move: OptionMove,
  loop: boolean,
): Option | null {
  const index = current === null ? -1 : options.indexOf(current);
  if (move === "next" || move === "prev") {
    return options[getNextIndex(index, move, { count: options.length, loop })] ?? null;
  }
  const target = index + (move === "pageDown" ? PAGE_SIZE : -PAGE_SIZE);
  return options[Math.min(Math.max(target, 0), options.length - 1)] ?? null;
}

export function getDefaultResultsText(count: number): string {
  if (count === 0) return "No results";
  return count === 1 ? "1 result" : `${count} results`;
}
