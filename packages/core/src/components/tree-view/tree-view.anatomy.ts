import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type TreeViewPart =
  | "root"
  | "label"
  | "content"
  | "item"
  | "itemIndicator"
  | "itemText"
  | "note";

export const anatomy: Anatomy<TreeViewPart> = createAnatomy("tree-view").parts(
  "root",
  "label",
  "content",
  "item",
  "itemIndicator",
  "itemText",
  "note",
);

export const parts: Record<TreeViewPart, AnatomyPart> = anatomy.build();

export interface TreeViewCssVars {
  // --- written ---
  /** Depth of a row or a note, 1-based, for the indentation. */
  "--sui-tree-view-level": "<integer>";
}
