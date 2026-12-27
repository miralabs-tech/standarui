import { Editable } from "../../../src/components/editable/composed";
import {
  EditableControl,
  EditableRoot,
  EditableText,
  EditableTrigger,
} from "../../../src/components/editable/editable";
import type { ParityCase } from "../../composed.harness";

export const parity: readonly ParityCase[] = [
  {
    name: "editable",
    composed: <Editable id="group" label="Group name" defaultValue="Work" />,
    parts: (
      <EditableRoot id="group" label="Group name" defaultValue="Work">
        <EditableTrigger />
        <EditableControl />
      </EditableRoot>
    ),
  },
  {
    name: "editable",
    composed: (
      <Editable
        id="group"
        label="Group name"
        editOnPress={false}
        placeholder="Add a name"
        parts={{ text: { className: "x" } }}
      />
    ),
    parts: (
      <EditableRoot id="group" label="Group name" placeholder="Add a name">
        <EditableText className="x" />
        <EditableControl />
      </EditableRoot>
    ),
  },
  {
    name: "editable",
    composed: (
      <Editable
        id="group"
        label="Group name"
        defaultEditing
        defaultValue="Work"
        parts={{ control: { className: "y" } }}
      />
    ),
    parts: (
      <EditableRoot id="group" label="Group name" defaultEditing defaultValue="Work">
        <EditableTrigger />
        <EditableControl className="y" />
      </EditableRoot>
    ),
  },
];
