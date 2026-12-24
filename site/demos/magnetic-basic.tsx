import { magnetic } from "@standarui/core/effects/magnetic";
import { Button } from "@standarui/react/button";
import type { ReactNode } from "react";

export function MagneticBasic(): ReactNode {
  return (
    <div data-demo="magnetic">
      <Button ref={magnetic}>Send</Button>
    </div>
  );
}
