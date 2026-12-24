import { morphView } from "@standarui/core/effects/morph-view";
import { Button } from "@standarui/react/button";
import { type ReactNode, useState } from "react";
import { flushSync } from "react-dom";

export function MorphViewBasic(): ReactNode {
  const [items, setItems] = useState(["One", "Two", "Three", "Four"]);
  const rotate = (): void => {
    void morphView(() => flushSync(() => setItems(([first = "", ...rest]) => [...rest, first])));
  };

  return (
    <div data-demo="morph-view">
      <Button onClick={rotate}>Rotate</Button>
      <ul>
        {items.map((item) => (
          <li key={item} style={{ viewTransitionName: `morph-${item}` }}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
