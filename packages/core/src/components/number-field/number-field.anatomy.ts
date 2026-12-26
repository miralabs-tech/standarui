import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type NumberFieldPart =
  | "root"
  | "control"
  | "incrementTrigger"
  | "decrementTrigger"
  | "glyph"
  | "hiddenInput";

export const anatomy: Anatomy<NumberFieldPart> = createAnatomy("number-field").parts(
  "root",
  "control",
  "incrementTrigger",
  "decrementTrigger",
  "glyph",
  "hiddenInput",
);

export const parts: Record<NumberFieldPart, AnatomyPart> = anatomy.build();
