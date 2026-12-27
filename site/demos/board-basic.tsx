import { Board } from "@standarui/react/board";
import { type ReactNode, useState } from "react";

const COLUMNS = [
  {
    key: "todo",
    label: "To do",
    items: [
      "Write the brief",
      "Review the draft",
      "Plan the week",
      "Book the room",
      "Order the badges",
      "Call the printer",
      "Draft the agenda",
    ],
  },
  { key: "doing", label: "Doing", items: ["Send the invoice"] },
  { key: "done", label: "Done", items: [] as string[] },
];

export function BoardBasic(): ReactNode {
  const [columns, setColumns] = useState(COLUMNS);

  const move = (key: string, to: string, before: string | null): void => {
    setColumns((current) =>
      current.map((column) => {
        const items = column.items.filter((item) => item !== key);
        if (column.key === to) {
          items.splice(before === null ? items.length : items.indexOf(before), 0, key);
        }
        return { ...column, items };
      }),
    );
  };

  return (
    <div data-demo="board">
      <Board
        label="Tasks"
        columns={columns}
        getKey={(task) => task}
        getLabel={(task) => task}
        moveLabel={(name) => `Move ${name}`}
        announceMove={({ phase, label, column, position, total }) =>
          `${label} ${phase}: ${column}, ${position} of ${total}`
        }
        onMove={({ key, to, before }) => move(key, to.column, before)}
      >
        {(task) => <span>{task}</span>}
      </Board>
    </div>
  );
}
