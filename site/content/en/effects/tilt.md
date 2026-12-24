---
title: Tilt
description: The element leans with the speed of a drag
---

While a pointer drags the element, `--sui-tilt` follows the horizontal velocity, and it returns to `0deg` when the pointer rests or lets go. It listens without capturing, so it shares a node with `trackDragAxis`.

```tsx
import { tilt } from "@/standarui/core/effects/tilt";

<div ref={tilt} />;
```

It moves nothing under reduced motion. On touch screens, set `touch-action` so the page does not take the gesture.

Add it with `standarui add tilt`.

```demo tilt-basic
```

## Stylesheet

The effect only writes states and channels. These lines make it visible:

```css
[data-card] {
  rotate: var(--sui-tilt, 0deg);
  touch-action: pan-y;
}
```

## Reference

```props tilt
```
