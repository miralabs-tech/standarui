---
title: Path Draw
description: The lines of an SVG draw themselves as it scrolls into view
---

The shapes of an SVG start undrawn, and their stroke follows the scroll until the drawing is complete. There is no JavaScript: an attribute and a stylesheet.

```tsx
<svg data-path-draw role="img" aria-label="A rising line" viewBox="0 0 100 40" fill="none" stroke="currentColor">
  <path pathLength="1" d="M0 35 L30 20 L60 28 L100 5" />
</svg>
```

Put `data-path-draw` on the `<svg>` and `pathLength="1"` on every shape to draw. `pathLength="1"` makes the whole length of a shape count as 1, so the stylesheet can draw any shape without measuring it. A shape without it is shown as it is.

The attribute gives the SVG no name. Give it one with `role="img"` and `aria-label`, or hide it with `aria-hidden="true"` when it is decorative.

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/path-draw.css";
```

Add it with `standarui add path-draw`.

```demo path-draw-basic
```

## Tuning

`--sui-path-draw-end` is where in its crossing of the viewport the drawing is complete. It is capped at 60% of the viewport height, so a drawing taller than the screen is not left unfinished while it is looked at. Set it on `:root` for the whole page, or on one SVG.

```css
:root {
  --sui-path-draw-end: 40%;
}
```

A drawing near the end of the page cannot travel that far: the last 20% of the viewport height of the scroll finish the effect, so it ends complete.

## Reduced motion and older browsers

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, and in print, the drawing is complete. `data-motion="full"` turns the motion back on against the system preference. A browser without scroll-driven animations shows the whole drawing too. An SVG that holds the focus is drawn. Once drawn, nothing is left on the shapes: their own dashes apply again.

An ancestor with `overflow: hidden` captures the timeline, so the drawing no longer follows the page scroll. Use `overflow: clip`, which does not.

## Reference

```props path-draw
```
