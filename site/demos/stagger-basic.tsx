import { stagger } from "@standarui/core/effects/stagger";
import { Button } from "@standarui/react/button";
import { type ReactNode, useState } from "react";

const ROWS = ["Inbox", "Drafts", "Sent", "Archive", "Spam"];

export function StaggerBasic(): ReactNode {
  const [run, setRun] = useState(0);

  return (
    <div data-demo="stagger">
      <Button onClick={() => setRun(run + 1)}>Mount again</Button>
      <ul key={run} ref={stagger}>
        {ROWS.map((row) => (
          <li key={row}>{row}</li>
        ))}
      </ul>
    </div>
  );
}
