import { type Anatomy, type AnatomyPart, createAnatomy } from "../../machine/anatomy";

/**
 * One scope, one anatomy. "toast-group" is not a second component: it is the
 * `group` part and the machine that owns it, which is why the region and the card
 * share `data-scope="toast"` — a second scope would have meant a second copy of
 * every rule that positions one against the other.
 *
 * No `root` above the group, on the dialog's reading: the region is portalled and
 * has nothing above it. `indicator` is a slot rather than a drawn glyph — the app
 * puts its own inline SVG in it, because a text glyph stands on its baseline and
 * paints its ink below the centre of the box that reserves it.
 */
export type ToastPart =
  | "group"
  | "root"
  | "indicator"
  | "title"
  | "description"
  | "actionTrigger"
  | "closeTrigger";

export const anatomy: Anatomy<ToastPart> = createAnatomy("toast").parts(
  "group",
  "root",
  "indicator",
  "title",
  "description",
  "actionTrigger",
  "closeTrigger",
);

export const parts: Record<ToastPart, AnatomyPart> = anatomy.build();

export interface ToastCssVars {
  // --- written ---
  /** Number of toasts in the region. */
  "--sui-toast-count": "<integer>";
  /** Position of a toast in the stack, the front one first. */
  "--sui-toast-index": "<integer>";
  /** Signed distance a toast sits from the front one when the stack is expanded. */
  "--sui-toast-offset": "<length>";
  /** Space the expanded stack occupies. */
  "--sui-toast-stack-size": "<length>";
  /** Signed distance a toast has been swiped, positive toward the inline end. */
  "--sui-toast-swipe-offset": "<length>";
  /** Duration of a slow release's settle. */
  "--sui-spring-smooth-duration": "<time>";
  /** Easing of a slow or medium release's settle. */
  "--sui-spring-smooth": "<easing-function>";
  /** Duration of a medium release's settle. */
  "--sui-duration-300": "<time>";
  /** Duration of a fast release's settle. */
  "--sui-duration-200": "<time>";
  /** Easing of a fast release's settle. */
  "--sui-ease-in": "<easing-function>";
  // --- read ---
  /** Space between expanded toasts, defaulting when it does not parse. */
  "--sui-toast-gap": "<length>";
}
