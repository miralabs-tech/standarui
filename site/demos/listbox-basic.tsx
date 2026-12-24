import { Listbox } from "@standarui/react/listbox";
import type { ReactNode } from "react";

export function ListboxBasic(): ReactNode {
  return (
    <Listbox
      label="Assignee"
      defaultValue={["ada"]}
      options={[
        { value: "ada", label: "Ada Lovelace" },
        { value: "alan", label: "Alan Turing" },
        { value: "barbara", label: "Barbara Liskov" },
        { value: "edsger", label: "Edsger Dijkstra" },
        { value: "grace", label: "Grace Hopper" },
      ]}
    />
  );
}
