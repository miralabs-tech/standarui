---
title: Stagger
description: The children of a container arrive one after another
---

On the first mount of the container, each child gets `--sui-stagger-index`, capped at `limit`, and the container carries `data-stagger="in"` until the last entry animation has ended. Children added later are not animated.

```tsx
import { createStagger, stagger } from "@/standarui/core/effects/stagger";

<ul ref={stagger} />;
const short = createStagger({ limit: 5 });
```

With server rendering, the list is visible before the effect runs. Select the numbered children, as below, so a child added during the run is left alone.

Add it with `standarui add stagger`.

```demo stagger-basic
```

## Stylesheet

The effect only writes states and channels. These lines make it visible:

```css
[data-stagger="in"] > [style*="--sui-stagger-index"] {
  animation: arrive 320ms ease-out both;
  animation-delay: calc(var(--sui-stagger-index) * 50ms);
}

@keyframes arrive {
  from {
    opacity: 0;
    translate: 0 8px;
  }
}
```

## Reference

```props stagger
```
