import { circleReveal } from "@standarui/core/site/circle-reveal";
import { Button } from "@standarui/react/button";
import type { ReactNode } from "react";

export function CircleRevealBasic(): ReactNode {
  return (
    <div data-demo="circle-reveal" ref={circleReveal}>
      <p>Move the pointer over this card.</p>
      <div data-circle-reveal>
        <p>There is a second layer under the circle.</p>
        <Button variant="plain">Read more</Button>
      </div>
    </div>
  );
}
