import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type EditablePart = "root" | "trigger" | "text" | "control";

export const anatomy: Anatomy<EditablePart> = createAnatomy("editable").parts(
  "root",
  "trigger",
  "text",
  "control",
);

export const parts: Record<EditablePart, AnatomyPart> = anatomy.build();
