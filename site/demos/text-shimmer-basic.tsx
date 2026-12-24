import { Button } from "@standarui/react/button";
import { TextShimmer } from "@standarui/react/text-shimmer";
import { type ReactNode, useState } from "react";

export function TextShimmerBasic(): ReactNode {
  const [active, setActive] = useState(true);

  return (
    <div data-demo="text-shimmer">
      <TextShimmer active={active}>Thinking about your question</TextShimmer>
      <Button onClick={() => setActive(!active)}>{active ? "Stop" : "Start"}</Button>
    </div>
  );
}
