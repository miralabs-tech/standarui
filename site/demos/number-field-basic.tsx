import { NumberField } from "@standarui/react/number-field";
import type { ReactNode } from "react";

export function NumberFieldBasic(): ReactNode {
  return (
    <div data-demo="number-field">
      <NumberField aria-label="Quantity" defaultValue={2} min={0} max={20} />
      <NumberField
        aria-label="Price"
        locale="en-US"
        formatOptions={{ style: "currency", currency: "USD" }}
        defaultValue={49.9}
        min={0}
        step={0.5}
      />
    </div>
  );
}
