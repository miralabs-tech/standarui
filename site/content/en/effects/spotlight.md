---
title: Spotlight
description: A light that follows the pointer or the keyboard focus
---

`--sui-spotlight-x` and `--sui-spotlight-y` hold the position of the pointer in the element's box. When the keyboard focus is inside, they point at the centre of the focused element, so keyboard users get the same effect.

```tsx
import { spotlight } from "@/standarui/core/effects/spotlight";

<nav ref={spotlight} />;
```

Under reduced motion the state stays `idle`.

Add it with `standarui add spotlight`.

```demo spotlight-basic
```

## Stylesheet

The effect only writes states and channels. These lines make it visible:

```css
[data-spotlight="pointer"],
[data-spotlight="focus"] {
  background-image: radial-gradient(
    8rem at var(--sui-spotlight-x) var(--sui-spotlight-y),
    rgb(31 79 216 / 0.25),
    transparent
  );
}
```

## Reference

```props spotlight
```
