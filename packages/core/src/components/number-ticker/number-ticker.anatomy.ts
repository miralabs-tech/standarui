import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type NumberTickerPart = "root" | "visual" | "digit" | "cell" | "symbol" | "value";

export const anatomy: Anatomy<NumberTickerPart> = createAnatomy("number-ticker").parts(
  "root",
  "visual",
  "digit",
  "cell",
  "symbol",
  "value",
);

export const parts: Record<NumberTickerPart, AnatomyPart> = anatomy.build();

export interface NumberTickerCssVars {
  // --- written ---
  /** The digit a place shows, from 0 to 9. */
  "--sui-number-ticker-digit": "<integer>";
}
