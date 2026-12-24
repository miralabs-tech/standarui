import { Button } from "@standarui/react/button";
import { Steps } from "@standarui/react/steps";
import { type ReactNode, useState } from "react";

const DELIVERY = [
  { key: "commit", label: "Commit" },
  { key: "dry-run", label: "Dry run", value: 0.4 },
  { key: "push", label: "Push" },
];

const WORDS = { pending: "waiting", current: "running", done: "done", failed: "failed" };

export function StepsBasic(): ReactNode {
  const [done, setDone] = useState(1);

  return (
    <div data-demo="steps">
      <Steps
        label="Delivery"
        steps={DELIVERY.map((step, index) => ({
          ...step,
          state: index < done ? "done" : index === done ? "current" : "pending",
        }))}
        positionText={({ label, position, total }) => `Step ${position} of ${total}: ${label}`}
        stateText={(state) => WORDS[state]}
      />
      <Button onClick={() => setDone(done === DELIVERY.length ? 0 : done + 1)}>Advance</Button>
    </div>
  );
}
