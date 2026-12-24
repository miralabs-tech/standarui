---
title: Clip Reveal
description: An element opens in a circle from the point that asked for it
---

When the element mounts, the effect writes the point it opens from and the distance to its farthest corner: the last pointer press if it is less than a second old, else the focused element, else the centre. `data-reveal="in"` stays until the animation ends.

```tsx
import { clipReveal } from "@/standarui/core/effects/clip-reveal";

{open ? <div ref={clipReveal} /> : null}
```

Importing the module adds one passive `pointerdown` listener on the document, because the press comes before the element exists.

Add it with `standarui add clip-reveal`.

```demo clip-reveal-basic
```

## Stylesheet

The effect only writes states and channels. These lines make it visible:

```css
[data-reveal="in"] {
  animation: reveal 400ms ease-out;
}

@keyframes reveal {
  from {
    clip-path: circle(0 at var(--sui-reveal-x) var(--sui-reveal-y));
  }
  to {
    clip-path: circle(var(--sui-reveal-radius) at var(--sui-reveal-x) var(--sui-reveal-y));
  }
}
```

## Reference

```props clip-reveal
```
