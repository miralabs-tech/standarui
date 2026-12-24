import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type DistributionBarPart =
  | "root"
  | "track"
  | "segment"
  | "description"
  | "legend"
  | "legendItem"
  | "legendMarker"
  | "legendLabel"
  | "legendValue";

export const anatomy: Anatomy<DistributionBarPart> = createAnatomy("distribution-bar").parts(
  "root",
  "track",
  "segment",
  "description",
  "legend",
  "legendItem",
  "legendMarker",
  "legendLabel",
  "legendValue",
);

export const parts: Record<DistributionBarPart, AnatomyPart> = anatomy.build();

export interface DistributionBarCssVars {
  // --- written ---
  /** Where a segment starts, from the inline start. */
  "--sui-distribution-bar-start": "<percentage>";
  /** How much of the bar a segment takes. */
  "--sui-distribution-bar-size": "<percentage>";
}
