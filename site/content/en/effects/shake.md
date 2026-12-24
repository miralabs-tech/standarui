---
title: Shake
description: A short shake when a field turns invalid
---

When `aria-invalid="true"` or `data-invalid` appears on the element or inside it, `data-shake` is set for one run and removed at `animationend`, or after one second. Nothing happens on the first mount. `playShake(node)` runs it by hand.

```tsx
import { playShake, shake } from "@/standarui/core/effects/shake";

<form ref={shake} />;
```

The shake never replaces the message: a written error tied to the field with `aria-describedby` stays mandatory.

Add it with `standarui add shake`.

```demo shake-basic
```

## Stylesheet

The effect only writes states and channels. These lines make it visible:

```css
[data-shake] {
  animation: shake 320ms ease-in-out;
}

@keyframes shake {
  20%,
  60% {
    translate: -6px;
  }
  40%,
  80% {
    translate: 6px;
  }
}
```

## Reference

```props shake
```
