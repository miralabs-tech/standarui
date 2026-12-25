---
title: Stacked Cards
description: Cards stay in place while the next one slides over them
---

Each card stays near the top of the viewport while the next one slides over it, and the covered card gets a little smaller. It is a function given to the `ref` of the list, and a stylesheet.

```tsx
import { stackedCards } from "@/standarui/core/site/stacked-cards";

<ol ref={stackedCards}>
  <li>First</li>
  <li>Second</li>
  <li>Third</li>
</ol>;
```

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/stacked-cards.css";
```

Add it with `standarui add stacked-cards`. An element that already has a ref takes `ref={composeRefs(mine, stackedCards)}`, with `composeRefs` from the React root entry; on a component that renders often, keep the composed ref in a `useMemo`, or the effect is reinstalled on each render.

Give the cards an opaque background, or the covered one shows through.

```demo stacked-cards-basic
```

## Tuning

`--sui-stacked-cards-top` is how far from the top of the viewport the cards stay. `--sui-stacked-cards-scale` is how small a covered card gets, as a share of its own size. Set them on `:root` for the whole page, or on one list.

```css
:root {
  --sui-stacked-cards-top: 64px;
}

.features {
  --sui-stacked-cards-scale: 0.8;
}
```

## Keyboard focus

A control that takes the keyboard focus on a covered card is scrolled back into view, so the next card does not hide it.

## Tall cards

A card taller than the viewport scrolls to its end before it stays.

## Reduced motion, print and older browsers

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, the cards still stack and none shrinks. `data-motion="full"` turns the motion back on against the system preference. In print, the cards neither stick nor shrink. A browser without scroll-driven animations stacks them without shrinking. Before the code runs, they are a plain list.

An ancestor with `overflow: hidden` captures the cards and the timeline, so they no longer follow the page scroll. Use `overflow: clip`, which does not.

## Reference

```props stacked-cards
```
