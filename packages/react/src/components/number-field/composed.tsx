import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import {
  NumberFieldControl,
  NumberFieldDecrementTrigger,
  NumberFieldHiddenInput,
  NumberFieldIncrementTrigger,
  NumberFieldRoot,
  type UseNumberFieldProps,
} from "./number-field";

export interface NumberFieldParts {
  readonly control?: PartProps<"input"> | undefined;
  readonly incrementTrigger?: PartProps<"button"> | undefined;
  readonly decrementTrigger?: PartProps<"button"> | undefined;
  readonly hiddenInput?: PartProps<"input"> | undefined;
}

export interface NumberFieldComposedProps
  extends UseNumberFieldProps,
    Omit<PartProps<"div", UseNumberFieldProps>, "children"> {
  readonly parts?: NumberFieldParts | undefined;
}

export function NumberField(props: NumberFieldComposedProps): ReactNode {
  const { parts, "aria-label": label, ...root } = props;

  return (
    <NumberFieldRoot {...root}>
      <NumberFieldControl aria-label={label} {...parts?.control} />
      <NumberFieldIncrementTrigger {...parts?.incrementTrigger} />
      <NumberFieldDecrementTrigger {...parts?.decrementTrigger} />
      {root.name === undefined ? null : <NumberFieldHiddenInput {...parts?.hiddenInput} />}
    </NumberFieldRoot>
  );
}
