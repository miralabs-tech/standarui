import {
  createOptionMatcher,
  filterEntries,
  flattenEntries,
  type OptionEntry,
  type OptionItem,
} from "../../collection/options";
import type { Service } from "../../machine/types";
import type { ComboboxSchema } from "./combobox.types";

type Reader = Pick<Service<ComboboxSchema>, "context" | "prop">;

export function getVisibleEntries({ context, prop }: Reader): readonly OptionEntry[] {
  const options = prop("options");
  const query = context.get("query");
  const filter = prop("filter");
  if (filter === null || query.trim() === "") return options;
  return filterEntries(
    options,
    filter === undefined ? createOptionMatcher(query) : (option) => filter(option, query),
  );
}

export function getEnabledOptions(entries: readonly OptionEntry[]): readonly OptionItem[] {
  return flattenEntries(entries).filter((option) => option.disabled !== true);
}

/**
 * The option Enter would choose. Derived rather than stored, so it can never name an
 * option the filter has just removed.
 */
export function getActiveOption(
  { context, prop }: Reader,
  options: readonly OptionItem[],
): OptionItem | null {
  if (!context.get("open")) return null;
  const highlighted = context.get("highlightedValue");
  const found = options.find((option) => option.value === highlighted);
  if (found !== undefined) return found;

  // A free text must not turn into the first suggestion, nor an erased one into a value.
  const typed = context.get("draft")?.trim() ?? "";
  if (typed === "" || prop("allowCustomValue") || prop("busy")) return null;
  return options[0] ?? null;
}

export function getValueText({ context, prop }: Reader): string {
  const value = context.get("value");
  if (value === null) return "";
  const option = flattenEntries(prop("options")).find((entry) => entry.value === value);
  if (option !== undefined) return option.label;
  const chosen = context.get("chosen");
  if (chosen?.value === value) return chosen.label;
  return prop("valueLabel") ?? value;
}
