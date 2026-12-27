import type { PropTypes } from "../../machine/prop-types";
import type { MachineSchema } from "../../machine/types";
import type { IntentScopeHost } from "../../nav";
import type { Direction } from "../../types";

export interface EditableCommitDetails {
  readonly value: string;
}

export interface EditableEditingChangeDetails {
  readonly editing: boolean;
}

export interface EditableMachineProps {
  readonly dir?: Direction | undefined;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly editing?: boolean | undefined;
  readonly defaultEditing?: boolean | undefined;
  readonly onEditingChange?: ((details: EditableEditingChangeDetails) => void) | undefined;
  /** A thenable keeps the field open until it settles; a rejection leaves it open. */
  readonly onCommit?: ((details: EditableCommitDetails) => unknown) | undefined;
  /** Names the field, and the trigger ahead of the text it shows. */
  readonly label?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly maxLength?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  /** Ids of the text describing this control — a `field` supplies them. */
  readonly describedBy?: string | undefined;
  /** The intent bus the gamepad's A and B arrive on. `null` disables the pad. */
  readonly intents?: IntentScopeHost | null | undefined;
}

export interface ResolvedEditableMachineProps extends EditableMachineProps {
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
  readonly intents: IntentScopeHost | null;
}

export interface EditableSchema extends MachineSchema {
  state: "idle" | "editing";
  props: ResolvedEditableMachineProps;
  context: {
    value: string;
    editing: boolean;
    /** The typed text while it is not kept, `null` otherwise. */
    draft: string | null;
    saving: boolean;
  };
  computed: { isEditable: boolean };
  refs: {
    /** The commit in flight; a later one or an unmount makes it stale. */
    run: number;
    /** Bumped on every close, so a late success does not close the next opening. */
    session: number;
    committing: boolean;
    /** The control had the focus and nobody took it. */
    focused: boolean;
    previous: HTMLElement | null;
  };
  event:
    | { type: "TRIGGER.CLICK" }
    | { type: "EDITING.SET"; editing: boolean }
    | { type: "EDITING.SYNC" }
    | { type: "CONTROL.INPUT"; text: string }
    | { type: "CONTROL.FOCUS" }
    | { type: "CONTROL.BLUR"; text: string }
    | { type: "CONTROL.COMMIT"; text: string }
    | { type: "CONTROL.CANCEL" }
    | { type: "COMMIT.SETTLE"; ok: boolean; value: string; session: number };
  action:
    | "open"
    | "setEditing"
    | "dropEditing"
    | "setDraft"
    | "markFocused"
    | "markLeft"
    | "commit"
    | "cancel"
    | "settleCommit"
    | "release";
  guard: "isEditable" | "shouldEdit";
  effect: "trackWork" | "takeFocus" | "captureIntents";
}

export interface EditableApi<T extends PropTypes = PropTypes> {
  readonly value: string;
  readonly editing: boolean;
  /** True while a promised `onCommit` has not settled. */
  readonly saving: boolean;
  readonly empty: boolean;
  /** What the trigger and the text show: the value, else the placeholder. */
  readonly text: string;
  readonly disabled: boolean;
  readonly invalid: boolean;
  setEditing(editing: boolean): void;
  getRootProps(): T["element"];
  getTriggerProps(): T["button"];
  getTextProps(): T["element"];
  getControlProps(): T["input"];
}
