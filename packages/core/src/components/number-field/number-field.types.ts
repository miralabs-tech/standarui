import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { IntentScopeHost } from "../../nav";
import type { Direction, InputModality } from "../../types";

export interface NumberFieldValueChangeDetails {
  readonly value: number | null;
}

export interface NumberFieldMachineProps {
  readonly dir?: Direction | undefined;
  readonly value?: number | null | undefined;
  readonly defaultValue?: number | null | undefined;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  /** Default 1. */
  readonly step?: number | undefined;
  /** What PageUp and PageDown move by. Default ten times `step`. */
  readonly largeStep?: number | undefined;
  /** Default `"en-US"`. */
  readonly locale?: string | undefined;
  /** Passed to `Intl.NumberFormat`. */
  readonly formatOptions?: Intl.NumberFormatOptions | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly required?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly name?: string | undefined;
  readonly form?: string | undefined;
  /** Ids of the text describing this control — a `field` supplies them. */
  readonly describedBy?: string | undefined;
  /** The intent bus the gamepad hold pushes its scope onto. `null` disables the pad. */
  readonly intents?: IntentScopeHost | null | undefined;
  readonly onValueChange?: ((details: NumberFieldValueChangeDetails) => void) | undefined;
}

export interface ResolvedNumberFieldMachineProps extends NumberFieldMachineProps {
  readonly step: number;
  readonly largeStep: number;
  readonly locale: string;
  readonly formatOptions: Intl.NumberFormatOptions;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly required: boolean;
  readonly invalid: boolean;
  readonly intents: IntentScopeHost | null;
}

export interface NumberFieldSchema extends MachineSchema {
  state: "idle" | "focused" | "engaged";
  props: ResolvedNumberFieldMachineProps;
  context: {
    value: number | null;
    /** The typed text while it is not committed, `null` otherwise. */
    draft: string | null;
    focusSource: InputModality | null;
  };
  computed: {
    text: string;
    isEditable: boolean;
    atMin: boolean;
    atMax: boolean;
  };
  refs: {
    entryValue: number | null;
    stopRepeat: VoidFunction | null;
    /** A hold that repeated swallows the click that ends it. */
    repeated: boolean;
  };
  event:
    | { type: "CONTROL.FOCUS" }
    | { type: "CONTROL.BLUR" }
    | { type: "CONTROL.INPUT"; text: string }
    | { type: "CONTROL.COMMIT" }
    | { type: "CONTROL.REVERT" }
    | { type: "CONTROL.STEP"; direction: 1 | -1; large: boolean }
    | { type: "TRIGGER.PRESS"; direction: 1 | -1 }
    | { type: "TRIGGER.REPEAT"; direction: 1 | -1 }
    | { type: "TRIGGER.RELEASE" }
    | { type: "TRIGGER.CLICK"; direction: 1 | -1 }
    | { type: "VALUE.SET"; value: number | null }
    | { type: "ENGAGE.START" }
    | { type: "ENGAGE.END"; committed: boolean }
    | { type: "FORM.RESET" };
  action:
    | "captureFocusSource"
    | "clearFocusSource"
    | "setDraft"
    | "commit"
    | "revert"
    | "step"
    | "startRepeat"
    | "repeatStep"
    | "stopRepeat"
    | "clickStep"
    | "setValue"
    | "snapshotValue"
    | "restoreValue"
    | "restoreInitialValue";
  guard: "isEditable" | "canEngage";
  effect:
    | "trackModality"
    | "trackFormReset"
    | "trackRepeat"
    | "captureSelectIntent"
    | "captureEngageIntents";
}

export interface NumberFieldApi<T extends PropTypes = PropTypes> {
  readonly value: number | null;
  /** What the control shows: the typed draft, else the formatted value. */
  readonly text: string;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly engaged: boolean;
  readonly atMin: boolean;
  readonly atMax: boolean;
  readonly focusSource: InputModality | null;
  readonly focusVisible: boolean;
  setValue(value: number | null): void;
  clear(): void;
  increment(): void;
  decrement(): void;
  getRootProps(): T["element"];
  getControlProps(): T["input"];
  getIncrementTriggerProps(): T["button"];
  getDecrementTriggerProps(): T["button"];
  getGlyphProps(): T["element"];
  getHiddenInputProps(): T["input"];
}
