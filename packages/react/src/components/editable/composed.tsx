import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import {
  EditableControl,
  EditableRoot,
  EditableText,
  EditableTrigger,
  type UseEditableProps,
} from "./editable";

export interface EditableParts {
  readonly trigger?: PartProps<"button"> | undefined;
  readonly text?: PartProps<"span"> | undefined;
  readonly control?: PartProps<"input"> | undefined;
}

export interface EditableComposedProps
  extends UseEditableProps,
    Omit<PartProps<"div", UseEditableProps>, "children"> {
  readonly label: string;
  /** `false` shows the text without a button: the app opens the field itself. */
  readonly editOnPress?: boolean | undefined;
  readonly parts?: EditableParts | undefined;
}

export function Editable(props: EditableComposedProps): ReactNode {
  const { editOnPress, parts, ...root } = props;

  return (
    <EditableRoot {...root}>
      {editOnPress === false ? (
        <EditableText {...parts?.text} />
      ) : (
        <EditableTrigger {...parts?.trigger} />
      )}
      <EditableControl {...parts?.control} />
    </EditableRoot>
  );
}
