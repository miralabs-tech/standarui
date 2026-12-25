import { FlipCard } from "@standarui/react/site/flip-card";
import type { ReactNode } from "react";

export function FlipCardBasic(): ReactNode {
  return (
    <div data-demo="flip-card">
      <FlipCard
        flipLabel="Details"
        front={
          <>
            <strong>Desk lamp</strong>
            <span>49 €</span>
          </>
        }
        back={
          <>
            <span>Brushed steel, warm light, 40 cm high.</span>
            <a href="#desk-lamp">See the lamp</a>
          </>
        }
      />
    </div>
  );
}
