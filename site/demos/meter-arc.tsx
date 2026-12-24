import { MeterArc as Arc, MeterRoot, MeterValueText } from "@standarui/react/meter";
import type { ReactNode } from "react";

export function MeterArc(): ReactNode {
  return (
    <MeterRoot value={80} aria-label="Occupancy">
      <Arc segments={40} />
      <MeterValueText>80%</MeterValueText>
    </MeterRoot>
  );
}
