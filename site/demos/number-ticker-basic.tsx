import { Button } from "@standarui/react/button";
import { NumberTicker } from "@standarui/react/number-ticker";
import { type ReactNode, useState } from "react";

export function NumberTickerBasic(): ReactNode {
  const [value, setValue] = useState(1234.5);

  return (
    <div data-demo="number-ticker">
      <NumberTicker value={value} formatOptions={{ minimumFractionDigits: 1 }} announce />
      <Button onClick={() => setValue(value + 137.3)}>Add</Button>
      <Button onClick={() => setValue(value - 89.1)}>Remove</Button>
    </div>
  );
}
