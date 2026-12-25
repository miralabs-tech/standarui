---
title: Scroll Morph
description: An element grows to its full shape as it scrolls into view
---

The element starts smaller, with rounded corners, and reaches its own size and shape by the middle of the viewport. There is no JavaScript: an attribute and a stylesheet.

```tsx
<figure data-scroll-morph>Grows as you scroll.</figure>
```

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/scroll-morph.css";
```

Add it with `standarui add scroll-morph`.

```demo scroll-morph-basic
```

## Tuning

`--sui-scroll-morph-scale` is the size the element starts at, as a share of its own. `--sui-scroll-morph-radius` is how round its corners start. Set them on `:root` for the whole page, or on one element.

```css
:root {
  --sui-scroll-morph-scale: 0.9;
}

.hero {
  --sui-scroll-morph-radius: 64px;
}
```

An element near the end of the page cannot travel that far: the last 20% of the viewport height of the scroll finish the effect, so it ends at its full shape.

## Reduced motion and older browsers

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, and in print, the element is neither scaled nor clipped. `data-motion="full"` turns the motion back on against the system preference. A browser without scroll-driven animations shows the element as it is. An element that holds the focus is at its full shape. Once there, nothing is left on it: its shadow, focus ring and own corners are not cut.

An ancestor with `overflow: hidden` captures the timeline, so the element no longer follows the page scroll. Use `overflow: clip`, which does not.

## Reference

```props scroll-morph
```
