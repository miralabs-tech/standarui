import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type CommandPalettePart =
  | "content"
  | "control"
  | "list"
  | "itemGroup"
  | "itemGroupLabel"
  | "item"
  | "itemText"
  | "empty"
  | "footer";

export const anatomy: Anatomy<CommandPalettePart> = createAnatomy("command-palette").parts(
  "content",
  "control",
  "list",
  "itemGroup",
  "itemGroupLabel",
  "item",
  "itemText",
  "empty",
  "footer",
);

export const parts: Record<CommandPalettePart, AnatomyPart> = anatomy.build();
