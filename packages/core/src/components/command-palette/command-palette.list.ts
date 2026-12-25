import {
  flattenEntries,
  getEnabledOptions,
  type OptionEntry,
  searchEntries,
} from "../../collection/options";
import type { Service } from "../../machine/types";
import type { CommandPaletteOption, CommandPaletteSchema } from "./command-palette.types";

type Reader = Pick<Service<CommandPaletteSchema>, "context" | "prop">;

export function getVisibleEntries({
  context,
  prop,
}: Reader): readonly OptionEntry<CommandPaletteOption>[] {
  return searchEntries(prop("options"), context.get("query"), prop("filter"));
}

export function getCount(reader: Reader): number {
  return flattenEntries(getVisibleEntries(reader)).length;
}

/** The options that can be run. */
export function getOptions(reader: Reader): readonly CommandPaletteOption[] {
  return getEnabledOptions(getVisibleEntries(reader));
}

/**
 * The option Enter would run. Derived rather than stored, so it can never name an
 * option the filter has just removed.
 */
export function getActiveOption(reader: Reader): CommandPaletteOption | null {
  const { context, prop } = reader;
  const options = getOptions(reader);
  const highlighted = context.get("highlightedValue");
  const found = options.find((option) => option.value === highlighted);
  if (found !== undefined) return found;
  // Unfiltered, the options shown may still answer the previous query.
  if (prop("busy") && prop("filter") === null) return null;
  return options[0] ?? null;
}
