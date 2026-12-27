import { Editable } from "@standarui/react/editable";
import { type ReactNode, useState } from "react";

export function EditableBasic(): ReactNode {
  const [editing, setEditing] = useState(false);

  return (
    <div data-demo="editable">
      <Editable label="Group name" defaultValue="Work" placeholder="Add a name" />
      <div data-demo-row="">
        <Editable
          label="Project name"
          defaultValue="Atlas"
          editOnPress={false}
          editing={editing}
          onEditingChange={(details) => setEditing(details.editing)}
        />
        <button type="button" onClick={() => setEditing(true)}>
          Rename
        </button>
      </div>
    </div>
  );
}
