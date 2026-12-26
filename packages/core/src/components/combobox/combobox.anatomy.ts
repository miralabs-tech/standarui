import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type ComboboxPart =
  | "root"
  | "control"
  | "trigger"
  | "glyph"
  | "hiddenInput"
  | "positioner"
  | "content"
  | "list"
  | "itemGroup"
  | "itemGroupLabel"
  | "item"
  | "itemIndicator"
  | "itemText"
  | "empty";

export const anatomy: Anatomy<ComboboxPart> = createAnatomy("combobox").parts(
  "root",
  "control",
  "trigger",
  "glyph",
  "hiddenInput",
  "positioner",
  "content",
  "list",
  "itemGroup",
  "itemGroupLabel",
  "item",
  "itemIndicator",
  "itemText",
  "empty",
);

export const parts: Record<ComboboxPart, AnatomyPart> = anatomy.build();

export interface ComboboxCssVars {
  // --- written ---
  /** Where the surface grows from, so a scale-in starts at the field. */
  "--sui-transform-origin": "<position>";
  /** Width of the field the surface is placed against. */
  "--sui-anchor-width": "<length>";
  /** Height of the field the surface is placed against. */
  "--sui-anchor-height": "<length>";
  /** Room left for the surface's width inside the boundary. */
  "--sui-available-width": "<length>";
  /** Room left for the surface's height inside the boundary. */
  "--sui-available-height": "<length>";
}
