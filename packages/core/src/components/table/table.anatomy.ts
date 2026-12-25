import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type TablePart =
  | "root"
  | "grid"
  | "header"
  | "headerRow"
  | "columnHeader"
  | "sortTrigger"
  | "sortIndicator"
  | "body"
  | "row"
  | "cell"
  | "expandTrigger"
  | "rowCheckbox"
  | "allCheckbox";

export const anatomy: Anatomy<TablePart> = createAnatomy("table").parts(
  "root",
  "grid",
  "header",
  "headerRow",
  "columnHeader",
  "sortTrigger",
  "sortIndicator",
  "body",
  "row",
  "cell",
  "expandTrigger",
  "rowCheckbox",
  "allCheckbox",
);

export const parts: Record<TablePart, AnatomyPart> = anatomy.build();

export interface TableCssVars {
  // --- written ---
  /** Depth of a row, 1-based, for the indentation. */
  "--sui-table-level": "<integer>";
}
