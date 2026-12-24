import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type ButtonPart = "root" | "loadingIndicator" | "label" | "doneLabel";

export const anatomy: Anatomy<ButtonPart> = createAnatomy("button").parts(
  "root",
  "loadingIndicator",
  "label",
  "doneLabel",
);

export const parts: Record<ButtonPart, AnatomyPart> = anatomy.build();
