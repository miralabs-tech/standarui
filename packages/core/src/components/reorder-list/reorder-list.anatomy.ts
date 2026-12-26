import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type ReorderListPart = "root" | "item" | "handle" | "moveUp" | "moveDown" | "glyph";

export const anatomy: Anatomy<ReorderListPart> = createAnatomy("reorder-list").parts(
  "root",
  "item",
  "handle",
  "moveUp",
  "moveDown",
  "glyph",
);

export const parts: Record<ReorderListPart, AnatomyPart> = anatomy.build();

export interface ReorderListCssVars {
  // --- written ---
  /** Distance of the dragged item from its place. */
  "--sui-reorder-list-offset": "<length>";
  /** Distance another item moves to make room. */
  "--sui-reorder-list-shift": "<length>";
}
