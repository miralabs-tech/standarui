---
title: Circle Reveal
description: A second layer shows through a circle that follows the pointer
---

A layer laid over a content shows through a circle that follows the pointer, and opens in full for the keyboard focus. It is a function given to the `ref` of the element that holds both, and a stylesheet.

```tsx
import { circleReveal } from "@/standarui/core/site/circle-reveal";

<div ref={circleReveal}>
  <p>The content</p>
  <div data-circle-reveal>
    <p>The layer</p>
  </div>
</div>;
```

The layer is a direct child of the element that carries the effect, and it covers it.

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/circle-reveal.css";
```

Add it with `standarui add circle-reveal`, which brings the `spotlight` effect with it. An element that already has a ref takes `ref={composeRefs(mine, circleReveal)}`, with `composeRefs` from the React root entry; on a component that renders often, keep the composed ref in a `useMemo`, or the effect is reinstalled on each render.

Give the layer an opaque background, or the content shows through it.

```demo circle-reveal-basic
```

## Keyboard focus

A control in the layer that takes the keyboard focus opens the layer in full. With no control in it, make the element focusable, with `tabIndex={0}`: the layer opens when the element takes the focus.

## What the layer covers

Put nothing essential below the layer: on a touch screen, under reduced motion and in print the layer is shown in full and covers it.

## Tuning

`--sui-circle-reveal-size` is how large the circle is under the pointer, from its centre to its edge. `--sui-circle-reveal-duration` is how long it takes to open and close. Set them on `:root` for the whole page, or on one element.

```css
:root {
  --sui-circle-reveal-size: 160px;
}

.hero {
  --sui-circle-reveal-duration: 500ms;
}
```

## Before the code runs

Before the code runs, the layer is shown in full. `data-motion="reduced"` on an ancestor, or the system preference, keeps it that way, and `data-motion="full"` turns the circle back on against the system preference.

## Reference

```props circle-reveal
```
