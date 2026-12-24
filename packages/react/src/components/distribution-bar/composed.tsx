import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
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
  type UseDistributionBarProps,
} from "./distribution-bar";

export interface DistributionBarParts {
  readonly track?: PartProps<"svg"> | undefined;
  readonly segment?: PartProps<"rect"> | undefined;
  readonly legend?: PartProps<"ul"> | undefined;
  readonly legendItem?: PartProps<"li"> | undefined;
}

export interface DistributionBarComposedProps
  extends UseDistributionBarProps,
    Omit<PartProps<"div", UseDistributionBarProps>, "children"> {
  readonly parts?: DistributionBarParts | undefined;
}

export function DistributionBar(props: DistributionBarComposedProps): ReactNode {
  const { parts, ...root } = props;

  return (
    <DistributionBarRoot {...root}>
      <DistributionBarTrack {...parts?.track}>
        <DistributionBarDescription />
        {root.segments.map((segment) => (
          <DistributionBarSegment {...parts?.segment} key={segment.key} segmentKey={segment.key} />
        ))}
      </DistributionBarTrack>
      <DistributionBarLegend {...parts?.legend}>
        {root.segments.map((segment) => (
          <DistributionBarLegendItem
            {...parts?.legendItem}
            key={segment.key}
            segmentKey={segment.key}
          >
            <DistributionBarLegendMarker segmentKey={segment.key} />
            <DistributionBarLegendLabel segmentKey={segment.key} />
            <DistributionBarLegendValue segmentKey={segment.key} />
          </DistributionBarLegendItem>
        ))}
      </DistributionBarLegend>
    </DistributionBarRoot>
  );
}
