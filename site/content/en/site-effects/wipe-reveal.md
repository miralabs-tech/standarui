---
title: Wipe Reveal
description: An element is uncovered from one side to the other as it scrolls into view
---

The element starts covered and is uncovered as it follows the scroll. There is no JavaScript: an attribute and a stylesheet.

```tsx
<figure data-wipe-reveal="right">Uncovered from left to right.</figure>
```

The value of the attribute is the direction of travel: `down` (the same as no value), `up`, `left` or `right`.

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/wipe-reveal.css";
```

Add it with `standarui add wipe-reveal`.

```demo wipe-reveal-basic
```

## Tuning

`--sui-wipe-reveal-end` is where in its crossing of the viewport the element is fully uncovered. It is capped at 60% of the viewport height, so an element taller than the screen does not stay covered while it is read. Set it on `:root` for the whole page, or on one element.

```css
:root {
  --sui-wipe-reveal-end: 30%;
}
```

An element near the end of the page cannot travel that far: the last 20% of the viewport height of the scroll finish the effect, so it ends uncovered.

## Reduced motion and older browsers

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, and in print, nothing is clipped. `data-motion="full"` turns the motion back on against the system preference. A browser without scroll-driven animations shows the whole element too. An element that holds the focus is fully uncovered. Once uncovered, nothing is left on it: its shadow and focus ring are not cut.

An ancestor with `overflow: hidden` captures the timeline, so the element no longer follows the page scroll. Use `overflow: clip`, which does not.

## Reference

```props wipe-reveal
```
