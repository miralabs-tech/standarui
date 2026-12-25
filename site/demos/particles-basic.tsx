import { Particles } from "@standarui/react/site/particles";
import type { ReactNode } from "react";

export function ParticlesBasic(): ReactNode {
  return (
    <div data-demo="particles">
      <Particles pauseLabel="Pause">
        <strong>Quiet motion</strong>
        <p>The dots drift behind this text.</p>
      </Particles>
    </div>
  );
}
