import { Button } from "@standarui/react/button";
import { IconFill } from "@standarui/react/icon-fill";
import { type ReactNode, useState } from "react";

const HEART = "M12 21 3.5 12.6a5.3 5.3 0 0 1 7.500-7.500l1 1 1-1a5.300 5.300 0 0 1 7.500 7.500Z";

export function IconFillBasic(): ReactNode {
  const [value, setValue] = useState(0.6);

  return (
    <div data-demo="icon-fill">
      <IconFill
        value={value}
        label="Storage used"
        outline={
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={HEART} fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        }
        fill={
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={HEART} fill="currentColor" />
          </svg>
        }
      />
      <Button onClick={() => setValue(value >= 1 ? 0 : Math.min(1, value + 0.2))}>Add</Button>
    </div>
  );
}
