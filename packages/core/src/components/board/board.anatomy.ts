import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type BoardPart =
  | "root"
  | "column"
  | "columnTitle"
  | "list"
  | "card"
  | "handle"
  | "slot"
  | "glyph";

export const anatomy: Anatomy<BoardPart> = createAnatomy("board").parts(
  "root",
  "column",
  "columnTitle",
  "list",
  "card",
  "handle",
  "slot",
  "glyph",
);

export const parts: Record<BoardPart, AnatomyPart> = anatomy.build();

export interface BoardCssVars {
  // --- written ---
  /** Horizontal distance of the card dragged by a pointer from its place. */
  "--sui-board-x": "<length>";
  /** Vertical distance of the card dragged by a pointer from its place. */
  "--sui-board-y": "<length>";
  /** Height of the lifted card, on the root for the slot to read. */
  "--sui-board-slot-height": "<length>";
}
