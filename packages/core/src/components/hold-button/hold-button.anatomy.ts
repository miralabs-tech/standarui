import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type HoldButtonPart = "root" | "gauge" | "label";

export const anatomy: Anatomy<HoldButtonPart> = createAnatomy("hold-button").parts(
  "root",
  "gauge",
  "label",
);

export const parts: Record<HoldButtonPart, AnatomyPart> = anatomy.build();

export interface HoldButtonCssVars {
  // --- written ---
  /** How long the hold lasts: the gauge's filling transition. */
  "--sui-hold-button-duration": "<time>";
  /** How long the gauge takes to empty after a release. */
  "--sui-hold-button-release": "<time>";
}
