import type { OptionEntry, OptionItem, OptionMove } from "../../collection/options";
import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { IntentScopeHost } from "../../nav";

export interface CommandPaletteOption extends OptionItem {
  /**
   * Names the second action, run by Alt+Enter, Alt+click or the gamepad's `secondary`
   * button. Without it the option has none, and those do nothing.
   */
  readonly secondaryLabel?: string | undefined;
}

export interface CommandPaletteSelectDetails {
  readonly value: string;
}

export interface CommandPaletteQueryChangeDetails {
  readonly query: string;
}

export interface CommandPaletteMachineProps {
  /** Commands and groups of commands, in the order they are shown. */
  readonly options?: readonly OptionEntry<CommandPaletteOption>[] | undefined;
  /**
   * Replaces the built-in filter, which looks for every typed word in the label and
   * the keywords, whatever the case and the accents. `null` shows `options` as given,
   * for an app that searches by itself from `onQueryChange`.
   */
  readonly filter?: ((option: CommandPaletteOption, query: string) => boolean) | null | undefined;
  readonly defaultQuery?: string | undefined;
  readonly onQueryChange?: ((details: CommandPaletteQueryChangeDetails) => void) | undefined;
  /**
   * The app is still searching: nothing is announced. With `filter={null}` nothing is
   * highlighted on its own either, because the options shown may answer an older query.
   */
  readonly busy?: boolean | undefined;

  readonly onSelect?: ((details: CommandPaletteSelectDetails) => void) | undefined;
  /** The second action of an option that has a `secondaryLabel`. */
  readonly onSecondarySelect?: ((details: CommandPaletteSelectDetails) => void) | undefined;

  /** Arrows wrap at both ends. On by default. */
  readonly loopFocus?: boolean | undefined;
  /** The accessible name of the field and of the list. */
  readonly label?: string | undefined;
  readonly placeholder?: string | undefined;
  /** What a screen reader hears when typing changes the results. In English by default. */
  readonly getResultsText?: ((count: number) => string) | undefined;

  /** The intent bus the gamepad drives the list through. `null` disables the pad. */
  readonly intents?: IntentScopeHost | null | undefined;
}

export interface ResolvedCommandPaletteMachineProps extends CommandPaletteMachineProps {
  readonly options: readonly OptionEntry<CommandPaletteOption>[];
  readonly busy: boolean;
  readonly loopFocus: boolean;
  readonly getResultsText: (count: number) => string;
  readonly intents: IntentScopeHost | null;
}

export interface CommandPaletteSchema extends MachineSchema {
  state: "idle";
  props: ResolvedCommandPaletteMachineProps;
  context: {
    query: string;
    /** Where the arrows or the pointer went; `getActiveOption` has the last word. */
    highlightedValue: string | null;
  };
  event:
    | { type: "CONTROL.INPUT"; text: string }
    | { type: "HIGHLIGHT.MOVE"; move: OptionMove }
    | { type: "HIGHLIGHT.COMMIT"; secondary: boolean }
    | { type: "ITEM.POINTERMOVE"; value: string }
    | { type: "ITEM.CLICK"; value: string; secondary: boolean };
  action:
    | "setQuery"
    | "moveHighlight"
    | "pointHighlight"
    | "commitHighlighted"
    | "commitItem"
    | "revealHighlighted"
    | "announceResults";
  effect: "prepareAnnouncer" | "captureIntents" | "trackScrollEdges";
}

export interface CommandPaletteItemProps {
  /** The `value` of one of the `options`. */
  readonly value: string;
}

export interface CommandPaletteItemGroupProps {
  readonly id: string;
}

export interface CommandPaletteApi<T extends PropTypes = PropTypes> {
  readonly query: string;
  /** The options left by the filter, groups included. */
  readonly entries: readonly OptionEntry<CommandPaletteOption>[];
  /** How many options the filter left. */
  readonly count: number;
  /** The option Enter would run. */
  readonly highlightedOption: CommandPaletteOption | null;
  readonly busy: boolean;
  getContentProps(): T["element"];
  getControlProps(): T["input"];
  getListProps(): T["element"];
  getItemGroupProps(props: CommandPaletteItemGroupProps): T["element"];
  getItemGroupLabelProps(props: CommandPaletteItemGroupProps): T["element"];
  getItemProps(props: CommandPaletteItemProps): T["element"];
  getItemTextProps(): T["element"];
  getEmptyProps(): T["element"];
  getFooterProps(): T["element"];
}
