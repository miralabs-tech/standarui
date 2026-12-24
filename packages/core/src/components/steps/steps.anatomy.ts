import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type StepsPart =
  | "root"
  | "status"
  | "list"
  | "item"
  | "marker"
  | "itemLabel"
  | "itemValue"
  | "itemState";

export const anatomy: Anatomy<StepsPart> = createAnatomy("steps").parts(
  "root",
  "status",
  "list",
  "item",
  "marker",
  "itemLabel",
  "itemValue",
  "itemState",
);

export const parts: Record<StepsPart, AnatomyPart> = anatomy.build();

export interface StepsCssVars {
  // --- written ---
  /** Done steps plus the value of the current ones, over the total. */
  "--sui-steps-ratio": "<number>";
}
