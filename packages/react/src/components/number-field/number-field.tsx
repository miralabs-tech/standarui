import * as numberField from "@standarui/core/number-field";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { inheritFromField, useFieldContext } from "../../field-context";
import { useIntentScopeHost } from "../../nav";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type NumberFieldApi = numberField.NumberFieldApi<ReactPropTypes>;

const NumberFieldContext = createPartContext<NumberFieldApi>("NumberField");

export interface UseNumberFieldProps
  extends numberField.NumberFieldMachineProps,
    MachineRuntimeProps {}

export function useNumberField(props: UseNumberFieldProps): NumberFieldApi {
  const host = useIntentScopeHost();

  return numberField.connect(
    useMachine(numberField.machine, {
      ...props,
      intents: props.intents === undefined ? host : props.intents,
    }),
    normalizeProps,
  );
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "value",
  "defaultValue",
  "min",
  "max",
  "step",
  "largeStep",
  "locale",
  "formatOptions",
  "placeholder",
  "disabled",
  "readOnly",
  "required",
  "invalid",
  "name",
  "form",
  "describedBy",
  "intents",
  "onValueChange",
] as const;

export interface NumberFieldRootProps
  extends UseNumberFieldProps,
    PartProps<"div", UseNumberFieldProps> {}

export function NumberFieldRoot(props: NumberFieldRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const field = useFieldContext();

  const api = useNumberField({
    ...inheritFromField(machineProps, field),
    ids: { control: field?.controlProps.id, ...machineProps.ids },
  });

  return (
    <NumberFieldContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </NumberFieldContext.Provider>
  );
}

export const NumberFieldControl: (props: PartProps<"input">) => ReactNode = createPart(
  NumberFieldContext,
  {
    name: "NumberFieldControl",
    element: "input",
    props: (api) => api.getControlProps(),
  },
);

function drawing(glyph: object, path: string): ReactNode {
  return (
    <svg {...glyph} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function NumberFieldIncrementTrigger(props: PartProps<"button">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = NumberFieldContext.usePart("NumberFieldIncrementTrigger");

  return useRender({
    render,
    asChild,
    element: "button",
    props: api.getIncrementTriggerProps(),
    elementProps,
    children: children ?? drawing(api.getGlyphProps(), "M8 3v10M3 8h10"),
  });
}

export function NumberFieldDecrementTrigger(props: PartProps<"button">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = NumberFieldContext.usePart("NumberFieldDecrementTrigger");

  return useRender({
    render,
    asChild,
    element: "button",
    props: api.getDecrementTriggerProps(),
    elementProps,
    children: children ?? drawing(api.getGlyphProps(), "M3 8h10"),
  });
}

export const NumberFieldHiddenInput: (props: PartProps<"input">) => ReactNode = createPart(
  NumberFieldContext,
  {
    name: "NumberFieldHiddenInput",
    element: "input",
    props: (api) => api.getHiddenInputProps(),
  },
);
