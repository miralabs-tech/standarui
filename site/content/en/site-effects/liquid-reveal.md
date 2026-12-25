---
title: Liquid Reveal
description: A second layer shows through a liquid that follows the pointer
---

A layer laid over a content shows through a liquid that follows the pointer: drops that join, stretch when the pointer moves fast and gather into a disc when it stops. It opens in full for the keyboard focus. It is a function given to the `ref` of the element that holds both, and a stylesheet.

```tsx
import { liquidReveal } from "@/standarui/core/site/liquid-reveal";

<div ref={liquidReveal}>
  <p>The content</p>
  <div data-liquid-reveal>
    <p>The layer</p>
  </div>
</div>;
```

The layer is a direct child of the element that carries the effect, and it covers it. The content can be anything: text, links, images.

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/liquid-reveal.css";
```

Add it with `standarui add liquid-reveal`, which brings the `spotlight` effect with it. An element that already has a ref takes `ref={composeRefs(mine, liquidReveal)}`, with `composeRefs` from the React root entry; on a component that renders often, keep the composed ref in a `useMemo`, or the effect is reinstalled on each render.

Give the layer an opaque background, or the content shows through it.

Take [circle-reveal](circle-reveal.md) instead when a plain disc is enough: it runs no code at each frame.

```demo liquid-reveal-basic
```

## Keyboard focus

A control in the layer that takes the keyboard focus opens the layer in full. With no control in it, make the element focusable, with `tabIndex={0}`: the layer opens when the element takes the focus.

## What the layer covers

Put nothing essential below the layer: on a touch screen, under reduced motion and in print the layer is shown in full and covers it.

## Tuning

`--sui-liquid-reveal-size` is how large the liquid is at rest, from its centre to its edge. `--sui-liquid-reveal-lag` is how late the last drop follows the pointer; at `0ms` it follows at once. Set them on `:root` for the whole page, or on one element.

```css
:root {
  --sui-liquid-reveal-size: 160px;
}

.hero {
  --sui-liquid-reveal-lag: 600ms;
}
```

## Before the code runs

Before the code runs, the layer is shown in full. `data-motion="reduced"` on an ancestor, or the system preference, keeps it that way, and `data-motion="full"` turns the liquid back on against the system preference.

## Reference

```props liquid-reveal
```
