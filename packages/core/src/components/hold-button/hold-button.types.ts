import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { Direction, InputModality } from "../../types";

export type HoldButtonState = "idle" | "holding" | "armed" | "confirmed";

export type HoldButtonSource = "pointer" | "keyboard";

export interface HoldButtonMachineProps {
  readonly dir?: Direction | undefined;
  readonly disabled?: boolean | undefined;
  /** Keeps the control focusable while disabled, with `aria-disabled`. */
  readonly focusableWhenDisabled?: boolean | undefined;
  /** False when the root is not a real `<button>`. */
  readonly nativeButton?: boolean | undefined;
  /** Milliseconds the hold has to last. Default 2000. */
  readonly duration?: number | undefined;
  /** Milliseconds the gauge takes to empty. Default 200. */
  readonly releaseDuration?: number | undefined;
  /** Milliseconds `confirmed` lasts. Default 600. */
  readonly confirmedDuration?: number | undefined;
  /** Milliseconds a second activation is waited for when the control cannot be held. Default 5000. */
  readonly armedDuration?: number | undefined;
  /** Announced when an activation that cannot be held arms the button. */
  readonly confirmAgainText?: string | undefined;
  readonly onConfirm?: (() => void) | undefined;
}

export interface ResolvedHoldButtonMachineProps extends HoldButtonMachineProps {
  readonly disabled: boolean;
  readonly focusableWhenDisabled: boolean;
  readonly nativeButton: boolean;
  readonly duration: number;
  readonly releaseDuration: number;
  readonly confirmedDuration: number;
  readonly armedDuration: number;
}

export interface HoldButtonSchema extends MachineSchema {
  state: HoldButtonState;
  props: ResolvedHoldButtonMachineProps;
  context: { focusSource: InputModality | null };
  refs: {
    source: HoldButtonSource | undefined;
    pointerDown: boolean;
    touch: boolean;
    clearDurations: VoidFunction | undefined;
  };
  event:
    | { type: "HOLD.START"; source: HoldButtonSource }
    | { type: "HOLD.CANCEL"; source: HoldButtonSource }
    | { type: "HOLD.ELAPSED" }
    | { type: "ROOT.CLICK"; detail: number }
    | { type: "ROOT.ESCAPE" }
    | { type: "ROOT.FOCUS" }
    | { type: "ROOT.BLUR" }
    | { type: "ARMED.ELAPSED" }
    | { type: "CONFIRMED.ELAPSED" }
    | { type: "DISABLED.CHANGE" }
    | { type: "DURATIONS.CHANGE" };
  action:
    | "setSource"
    | "writeDurations"
    | "invokeOnConfirm"
    | "announceConfirmAgain"
    | "captureFocusSource"
    | "clearFocusSource";
  guard: "isInteractive" | "isDisabled" | "isHoldSource" | "isUnheldClick";
  effect:
    | "trackModality"
    | "trackPointerPress"
    | "trackDurations"
    | "waitHold"
    | "waitArmed"
    | "waitConfirmed";
}

export interface HoldButtonApi<T extends PropTypes = PropTypes> {
  readonly state: HoldButtonState;
  readonly disabled: boolean;
  /** True only while focused, and only when that source warrants a ring. */
  readonly focusVisible: boolean;
  getRootProps(): T["button"];
  getGaugeProps(): T["element"];
  getLabelProps(): T["element"];
}
