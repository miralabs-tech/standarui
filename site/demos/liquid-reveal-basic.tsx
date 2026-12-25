import { liquidReveal } from "@standarui/core/site/liquid-reveal";
import { Button } from "@standarui/react/button";
import type { ReactNode } from "react";

export function LiquidRevealBasic(): ReactNode {
  return (
    <div data-demo="liquid-reveal" ref={liquidReveal}>
      <p data-demo-title="">Move the pointer.</p>
      <p>The liquid follows it over this card.</p>
      <div data-liquid-reveal>
        <p data-demo-title="">A second layer.</p>
        <Button variant="plain">Read more</Button>
      </div>
    </div>
  );
}
