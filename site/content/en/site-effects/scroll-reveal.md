---
title: Scroll Reveal
description: An element fades and rises into place as it scrolls into view
---

The element starts transparent and slightly low, and follows the scroll until it is in place. There is no JavaScript: an attribute and a stylesheet.

```tsx
<section data-scroll-reveal>Fades in as you scroll.</section>
```

Import the sheet once. It imports the base shared by the site effects itself.

```css
@import "@/standarui/styles/site/scroll-reveal.css";
```

Add it with `standarui add scroll-reveal`.

```demo scroll-reveal-basic
```

## Tuning

`--sui-scroll-reveal-distance` is how far the element rises. Set it on `:root` for the whole page, or on one element.

```css
:root {
  --sui-scroll-reveal-distance: 48px;
}

.hero {
  --sui-scroll-reveal-distance: 80px;
}
```

## Reduced motion and older browsers

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, and in print, the element is in its final state. `data-motion="full"` turns the motion back on against the system preference. A browser without scroll-driven animations shows the final state too: nothing stays hidden. An element that holds the focus is fully visible.

An ancestor with `overflow: hidden` captures the timeline, so the element no longer follows the page scroll. Use `overflow: clip`, which does not.

## Reference

```props scroll-reveal
```
