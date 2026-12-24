import { HoldButton } from "@standarui/react/hold-button";
import { type ReactNode, useState } from "react";

export function HoldButtonBasic(): ReactNode {
  const [count, setCount] = useState(0);

  return (
    <div data-demo="hold-button">
      <HoldButton
        confirmAgainText="Press again to delete"
        onConfirm={() => setCount((value) => value + 1)}
      >
        Hold to delete
      </HoldButton>
      <span>Deleted: {count}</span>
    </div>
  );
}
