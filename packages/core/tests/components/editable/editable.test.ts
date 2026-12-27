import { describe, expect, it } from "vitest";
import { connect } from "../../../src/components/editable/editable.connect";
import { machine } from "../../../src/components/editable/editable.machine";
import type {
  EditableApi,
  EditableMachineProps,
  EditableSchema,
} from "../../../src/components/editable/editable.types";
import { connectWithoutDom, type PlainPropTypes } from "../node-harness";

type Api = EditableApi<PlainPropTypes>;

const build = (props: EditableMachineProps = {}) =>
  connectWithoutDom<EditableSchema, Api>({ machine, connect, id: "e1", props }).api();

describe("editable without a DOM", () => {
  it("renders the value in a named trigger, with the control put away", () => {
    const api = build({ label: "Group name", defaultValue: "Work" });

    expect(api.editing).toBe(false);
    expect(api.text).toBe("Work");
    expect(api.getTriggerProps()["aria-label"]).toBe("Group name: Work");
    expect(api.getTriggerProps().type).toBe("button");
    expect(api.getTriggerProps().hidden).toBe(false);
    expect(api.getTextProps().hidden).toBe(false);
    expect(api.getControlProps().hidden).toBe(true);
    expect(api.getControlProps()["aria-label"]).toBe("Group name");
    expect(api.getRootProps()["data-empty"]).toBeUndefined();
  });

  it("shows the placeholder for an empty value and marks it", () => {
    const api = build({ label: "Group name", placeholder: "Add a name" });

    expect(api.text).toBe("Add a name");
    expect(api.empty).toBe(true);
    expect(api.getRootProps()["data-empty"]).toBe("");
    expect(api.getTriggerProps()["aria-label"]).toBe("Group name: Add a name");
    expect(build({ label: "Group name" }).getTriggerProps()["aria-label"]).toBe("Group name");
    expect(build().getTriggerProps()["aria-label"]).toBeUndefined();
  });

  it("starts open under `defaultEditing` or `editing`, unless locked", () => {
    for (const props of [{ defaultEditing: true }, { editing: true }]) {
      const api = build({ ...props, defaultValue: "Work" });
      expect(api.editing).toBe(true);
      expect(api.getControlProps().hidden).toBe(false);
      expect(api.getControlProps().value).toBe("Work");
      expect(api.getTriggerProps().hidden).toBe(true);
    }
    expect(build({ defaultEditing: true, disabled: true }).editing).toBe(false);
    expect(build({ defaultEditing: true, readOnly: true }).editing).toBe(false);
  });

  it("disables the trigger when disabled, and leaves it focusable when read-only", () => {
    expect(build({ disabled: true }).getTriggerProps().disabled).toBe(true);
    expect(build({ readOnly: true }).getTriggerProps().disabled).toBe(false);
  });

  it("passes the field's description and validity to the control", () => {
    const control = build({
      invalid: true,
      describedBy: "error",
      maxLength: 12,
    }).getControlProps();

    expect(control["aria-invalid"]).toBe("true");
    expect(control["aria-describedby"]).toBe("error");
    expect(control.maxLength).toBe(12);
  });
});
