import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

export type SwipeActionsPart = "root" | "content" | "group" | "action" | "trigger";

export const anatomy: Anatomy<SwipeActionsPart> = createAnatomy("swipe-actions").parts(
  "root",
  "content",
  "group",
  "action",
  "trigger",
);

export const parts: Record<SwipeActionsPart, AnatomyPart> = anatomy.build();

export interface SwipeActionsCssVars {
  // --- written ---
  /** How far the content has travelled, positive toward the inline end. */
  "--sui-swipe-actions-offset": "<length>";
  /** Width of the actions of the side being shown. */
  "--sui-swipe-actions-size": "<length>";
}
