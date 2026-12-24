import { SwipeActions } from "@standarui/react/swipe-actions";
import { type ReactNode, useState } from "react";

export function SwipeActionsBasic(): ReactNode {
  const [last, setLast] = useState("Swipe a row on a touch screen, or use its menu.");

  return (
    <div data-demo="swipe-actions">
      {["Report.pdf", "Notes.txt", "Budget.xlsx"].map((name) => (
        <SwipeActions
          key={name}
          menuLabel={`Actions for ${name}`}
          actions={[
            {
              key: "archive",
              label: "Archive",
              side: "start",
              onSelect: () => setLast(`Archived ${name}`),
            },
            {
              key: "delete",
              label: "Delete",
              side: "end",
              destructive: true,
              onSelect: () => setLast(`Deleted ${name}`),
            },
          ]}
        >
          <span>{name}</span>
        </SwipeActions>
      ))}
      <p>{last}</p>
    </div>
  );
}
