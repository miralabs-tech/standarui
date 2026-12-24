import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type SkeletonPart = "root" | "placeholder" | "status" | "content" | "block" | "line";

export const anatomy: Anatomy<SkeletonPart> = createAnatomy("skeleton").parts(
  "root",
  "placeholder",
  "status",
  "content",
  "block",
  "line",
);

export const parts: Record<SkeletonPart, AnatomyPart> = anatomy.build();
