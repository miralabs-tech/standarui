---
title: Text Shimmer
description: Text that shimmers while something is running
---

`<TextShimmer active>` wraps a sentence in a `span` with `data-state="active"` or `"still"`. It stops after `pauseAfter` (5000 ms), because motion longer than 5 s needs a way to stop it (WCAG 2.2.2): pass `null` only when your app has its own pause. Turning `active` off then on restarts it. The text stays plain text for assistive technology.

```tsx
import { TextShimmer } from "@/standarui/react/components/text-shimmer";

<TextShimmer active>Thinking</TextShimmer>;
```

```demo text-shimmer-basic
```

## Stylesheet

Under reduced motion, by `data-motion` or by the media query, the component says `still`. Server HTML cannot know it, so turn the animation off under `prefers-reduced-motion: reduce` too:

```css
[data-part~="text-shimmer:root"][data-state="active"] {
  background: linear-gradient(
      100deg,
      color-mix(in srgb, currentcolor 45%, transparent) 35%,
      currentcolor 50%,
      color-mix(in srgb, currentcolor 45%, transparent) 65%
    )
    0 0 / 200% 100%;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: shimmer 1.6s linear infinite;
}

@keyframes shimmer {
  from {
    background-position: 100% 0;
  }
  to {
    background-position: -100% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  [data-part~="text-shimmer:root"] {
    background: none;
    -webkit-text-fill-color: currentcolor;
    animation: none;
  }
}
```

## Props

```props text-shimmer
```
