---
title: Magnetic
description: The element follows a mouse while it is over it
---

An effect is a function given to `ref`. It works on any element, installs on the node and removes everything it wrote when the element leaves.

```tsx
import { createMagnetic, magnetic } from "@/standarui/core/effects/magnetic";

<Button ref={magnetic}>Send</Button>;
const soft = createMagnetic({ strength: 0.2 });
```

Create a variant outside render. An element that already has a ref takes `ref={composeRefs(mine, magnetic)}`, with `composeRefs` from the React root entry; on a component that renders often, keep the composed ref in a `useMemo`, or the effect is reinstalled on each render.

Only a mouse moves it, never a touch or a pen, and nothing happens on a disabled element or under reduced motion.

Add it with `standarui add magnetic`.

```demo magnetic-basic
```

## Stylesheet

The effect only writes states and channels. These lines make it visible:

```css
[data-magnetic] {
  translate: var(--sui-magnetic-x, 0px) var(--sui-magnetic-y, 0px);
  transition: translate 200ms ease-out;
}
```

## Reference

```props magnetic
```
