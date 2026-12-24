import { ReorderList } from "@standarui/react/reorder-list";
import { type ReactNode, useState } from "react";

const TASKS = ["Write the brief", "Review the draft", "Send the invoice", "Plan the week"];

export function ReorderListBasic(): ReactNode {
  const [tasks, setTasks] = useState(TASKS);

  return (
    <div data-demo="reorder-list">
      <ReorderList
        aria-label="Tasks"
        items={tasks}
        getKey={(task) => task}
        getLabel={(task) => task}
        moveUpLabel={(name) => `Move ${name} up`}
        moveDownLabel={(name) => `Move ${name} down`}
        announceMove={({ label, position, total }) => `${label}: ${position} of ${total}`}
        onReorder={(next) => setTasks(next)}
      >
        {(task) => <span>{task}</span>}
      </ReorderList>
    </div>
  );
}
