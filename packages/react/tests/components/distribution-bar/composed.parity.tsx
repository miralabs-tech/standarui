import { DistributionBar } from "../../../src/components/distribution-bar/composed";
import {
  DistributionBarDescription,
  DistributionBarLegend,
  DistributionBarLegendItem,
  DistributionBarLegendLabel,
  DistributionBarLegendMarker,
  DistributionBarLegendValue,
  DistributionBarRoot,
  DistributionBarSegment,
  DistributionBarTrack,
} from "../../../src/components/distribution-bar/distribution-bar";
import type { ParityCase } from "../../composed.harness";

const SEGMENTS = [{ key: "stable", label: "Stable", value: 1005 }];

export const parity: readonly ParityCase[] = [
  {
    name: "distribution-bar",
    composed: <DistributionBar id="patients" label="Patients" segments={SEGMENTS} />,
    parts: (
      <DistributionBarRoot id="patients" label="Patients" segments={SEGMENTS}>
        <DistributionBarTrack>
          <DistributionBarDescription />
          <DistributionBarSegment segmentKey="stable" />
        </DistributionBarTrack>
        <DistributionBarLegend>
          <DistributionBarLegendItem segmentKey="stable">
            <DistributionBarLegendMarker segmentKey="stable" />
            <DistributionBarLegendLabel segmentKey="stable" />
            <DistributionBarLegendValue segmentKey="stable" />
          </DistributionBarLegendItem>
        </DistributionBarLegend>
      </DistributionBarRoot>
    ),
  },
];
