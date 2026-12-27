import * as editable from "@standarui/core/editable";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { inheritFromField, useFieldContext } from "../../field-context";
import { useIntentScopeHost } from "../../nav";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type EditableApi = editable.EditableApi<ReactPropTypes>;

const EditableContext = createPartContext<EditableApi>("Editable");

export interface UseEditableProps extends editable.EditableMachineProps, MachineRuntimeProps {}

export function useEditable(props: UseEditableProps): EditableApi {
  const host = useIntentScopeHost();

  return editable.connect(
    useMachine(editable.machine, {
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
  "editing",
  "defaultEditing",
  "onEditingChange",
  "onCommit",
  "label",
  "placeholder",
  "maxLength",
  "disabled",
  "readOnly",
  "invalid",
  "describedBy",
  "intents",
] as const;

export interface EditableRootProps extends UseEditableProps, PartProps<"div", UseEditableProps> {}

export function EditableRoot(props: EditableRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const field = useFieldContext();

  const api = useEditable({
    ...inheritFromField(machineProps, field),
    ids: { control: field?.controlProps.id, ...machineProps.ids },
  });

  return (
    <EditableContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </EditableContext.Provider>
  );
}

export function EditableTrigger(props: PartProps<"button">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = EditableContext.usePart("EditableTrigger");

  const element = useRender({
    render,
    asChild,
    element: "button",
    props: api.getTriggerProps(),
    elementProps,
    children: children ?? api.text,
  });

  return api.editing ? null : element;
}

export function EditableText(props: PartProps<"span">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = EditableContext.usePart("EditableText");

  const element = useRender({
    render,
    asChild,
    element: "span",
    props: api.getTextProps(),
    elementProps,
    children: children ?? api.text,
  });

  return api.editing ? null : element;
}

const Control: (props: PartProps<"input">) => ReactNode = createPart(EditableContext, {
  name: "EditableControl",
  element: "input",
  props: (api) => api.getControlProps(),
});

export function EditableControl(props: PartProps<"input">): ReactNode {
  return EditableContext.usePart("EditableControl").editing ? <Control {...props} /> : null;
}
