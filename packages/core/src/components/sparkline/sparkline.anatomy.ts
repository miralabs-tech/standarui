import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type SparklinePart = "root" | "bar" | "line" | "description";

export const anatomy: Anatomy<SparklinePart> = createAnatomy("sparkline").parts(
  "root",
  "bar",
  "line",
  "description",
);

export const parts: Record<SparklinePart, AnatomyPart> = anatomy.build();
