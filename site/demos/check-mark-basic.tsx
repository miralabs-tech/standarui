import { Button } from "@standarui/react/button";
import { CheckMark } from "@standarui/react/check-mark";
import { type ReactNode, useState } from "react";

export function CheckMarkBasic(): ReactNode {
  const [drawn, setDrawn] = useState(false);

  return (
    <div data-demo="check-mark">
      <CheckMark drawn={drawn} label={drawn ? "Done" : undefined} />
      <Button onClick={() => setDrawn((value) => !value)}>Toggle</Button>
    </div>
  );
}
