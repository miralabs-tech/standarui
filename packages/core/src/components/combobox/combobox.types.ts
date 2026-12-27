import type { OptionEntry, OptionItem, OptionMove } from "../../collection/options";
import type { DismissReason } from "../../interaction/layer-stack";
import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { IntentScopeHost } from "../../nav";
import type { Placement } from "../../positioner/compute-position";
import type { Direction, Rect } from "../../types";

export interface ComboboxValueChangeDetails {
  readonly value: string | null;
}

export interface ComboboxOpenChangeDetails {
  readonly open: boolean;
}

export interface ComboboxQueryChangeDetails {
  readonly query: string;
}

export interface ComboboxMachineProps {
  /** Options and groups of options, in the order they are shown. */
  readonly options?: readonly OptionEntry[] | undefined;
  /**
   * Replaces the built-in filter, which looks for every typed word in the label and
   * the keywords, whatever the case and the accents. `null` shows `options` as given,
   * for an app that searches by itself from `onQueryChange`.
   */
  readonly filter?: ((option: OptionItem, query: string) => boolean) | null | undefined;
  /** The text the options are filtered by: what was typed since the list opened. */
  readonly onQueryChange?: ((details: ComboboxQueryChangeDetails) => void) | undefined;
  /** The app is still searching: nothing is announced nor highlighted on its own. */
  readonly busy?: boolean | undefined;

  readonly value?: string | null | undefined;
  readonly defaultValue?: string | null | undefined;
  readonly onValueChange?: ((details: ComboboxValueChangeDetails) => void) | undefined;
  /** The text of `value` while no option carries it. */
  readonly valueLabel?: string | undefined;
  /** Accepts a text that is not an option; it becomes the value. */
  readonly allowCustomValue?: boolean | undefined;

  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((details: ComboboxOpenChangeDetails) => void) | undefined;

  /** Default `"bottom-start"`. */
  readonly placement?: Placement | undefined;
  readonly gap?: number | undefined;
  readonly offset?: number | undefined;
  readonly flip?: boolean | undefined;
  readonly shift?: boolean | undefined;
  readonly padding?: number | undefined;
  /** The list is at least as wide as the field. On by default. */
  readonly matchWidth?: boolean | undefined;
  readonly strategy?: "absolute" | "fixed" | undefined;
  readonly boundary?: (() => Rect) | undefined;

  /** Left unset, the resolved page direction governs. */
  readonly dir?: Direction | undefined;
  /** Arrows wrap at both ends. On by default. */
  readonly loopFocus?: boolean | undefined;
  /** The accessible name when no `<label>` names the control. */
  readonly label?: string | undefined;
  readonly placeholder?: string | undefined;
  /** Ids of the text describing this control — a `field` supplies them. */
  readonly describedBy?: string | undefined;
  /** What a screen reader hears when typing changes the results. In English by default. */
  readonly getResultsText?: ((count: number) => string) | undefined;

  readonly name?: string | undefined;
  readonly form?: string | undefined;
  readonly required?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;

  /** The layer this one opened from — adapters default it from their layer context. */
  readonly parentId?: string | undefined;
  /** The intent bus the gamepad drives the list through. `null` disables the pad. */
  readonly intents?: IntentScopeHost | null | undefined;
}

export interface ResolvedComboboxMachineProps extends ComboboxMachineProps {
  readonly options: readonly OptionEntry[];
  readonly busy: boolean;
  readonly allowCustomValue: boolean;
  readonly placement: Placement;
  readonly gap: number;
  readonly offset: number;
  readonly flip: boolean;
  readonly shift: boolean;
  readonly padding: number;
  readonly matchWidth: boolean;
  readonly strategy: "absolute" | "fixed";
  readonly loopFocus: boolean;
  readonly getResultsText: (count: number) => string;
  readonly required: boolean;
  readonly invalid: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly intents: IntentScopeHost | null;
}

export interface ComboboxSchema extends MachineSchema {
  state: "open" | "closed";
  props: ResolvedComboboxMachineProps;
  context: {
    /** The state is a projection of it. */
    open: boolean;
    value: string | null;
    /** The typed text while it is not settled, `null` otherwise. */
    draft: string | null;
    /** Kept through the close, or the list would fill up again while it fades out. */
    query: string;
    /** Where the arrows or the pointer went; `getActiveOption` has the last word. */
    highlightedValue: string | null;
    /** The label of the value chosen here, for when `options` no longer carries it. */
    chosen: { readonly value: string; readonly label: string } | null;
    surfaceDir: Direction | null;
    currentPlacement: Placement;
  };
  computed: {
    isEditable: boolean;
  };
  refs: {
    openRequested: boolean;
  };
  event:
    | { type: "CONTROL.INPUT"; text: string }
    | { type: "CONTROL.CLICK" }
    | { type: "CONTROL.BLUR" }
    | { type: "CONTROL.SETTLE" }
    | { type: "CONTROL.REVERT" }
    | { type: "TRIGGER.CLICK" }
    | { type: "LIST.OPEN"; end: "first" | "last" }
    | { type: "HIGHLIGHT.MOVE"; move: OptionMove }
    | { type: "HIGHLIGHT.COMMIT" }
    | { type: "ITEM.POINTERMOVE"; value: string }
    | { type: "ITEM.CLICK"; value: string }
    | { type: "CONTENT.DISMISS"; reason: DismissReason }
    | { type: "POSITION.SYNC"; placement: Placement }
    | { type: "VALUE.SET"; value: string | null }
    | { type: "OPEN.SET"; open: boolean }
    | { type: "OPEN.SYNC" }
    | { type: "FORM.RESET" };
  action:
    | "setDraft"
    | "openList"
    | "closeList"
    | "adoptOpen"
    | "forgetOpenRequest"
    | "focusControl"
    | "settle"
    | "revert"
    | "moveHighlight"
    | "pointHighlight"
    | "commitHighlighted"
    | "chooseItem"
    | "revealHighlighted"
    | "announceResults"
    | "setValue"
    | "setOpen"
    | "syncPlacement"
    | "restoreInitialValue";
  guard: "isEditable" | "isOpen";
  effect:
    | "prepareAnnouncer"
    | "trackFormReset"
    | "captureIntents"
    | "trackSurfaceDir"
    | "trackDismissable"
    | "trackAnchorPosition"
    | "trackScrollEdges";
}

export interface ComboboxItemProps {
  /** The `value` of one of the `options`. */
  readonly value: string;
}

export interface ComboboxItemGroupProps {
  readonly id: string;
}

export interface ComboboxApi<T extends PropTypes = PropTypes> {
  readonly open: boolean;
  readonly value: string | null;
  /** What the control shows: the typed draft, else the label of the value. */
  readonly text: string;
  readonly query: string;
  /** The options left by the filter, groups included. */
  readonly entries: readonly OptionEntry[];
  /** How many options the filter left. */
  readonly count: number;
  readonly highlightedValue: string | null;
  readonly busy: boolean;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly contentId: string;
  setValue(value: string | null): void;
  setOpen(open: boolean): void;
  getRootProps(): T["element"];
  getControlProps(): T["input"];
  getTriggerProps(): T["button"];
  getGlyphProps(): T["element"];
  getHiddenInputProps(): T["input"];
  getPositionerProps(): T["element"];
  getContentProps(): T["element"];
  getListProps(): T["element"];
  getItemGroupProps(props: ComboboxItemGroupProps): T["element"];
  getItemGroupLabelProps(props: ComboboxItemGroupProps): T["element"];
  getItemProps(props: ComboboxItemProps): T["element"];
  getItemIndicatorProps(props: ComboboxItemProps): T["element"];
  getItemTextProps(): T["element"];
  getEmptyProps(): T["element"];
}
