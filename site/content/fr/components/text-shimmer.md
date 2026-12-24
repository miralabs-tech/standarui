---
title: Text Shimmer
description: Un texte qui miroite tant que quelque chose est en cours
---

`<TextShimmer active>` entoure une phrase d'un `span` avec `data-state="active"` ou `"still"`. Il s'arrête après `pauseAfter` (5000 ms), car un mouvement de plus de 5 s doit pouvoir être arrêté (WCAG 2.2.2) : ne passez `null` que si votre app a sa propre pause. Couper `active` puis le remettre le relance. Le texte reste du texte simple pour les technologies d'assistance.

```tsx
import { TextShimmer } from "@/standarui/react/components/text-shimmer";

<TextShimmer active>Thinking</TextShimmer>;
```

```demo text-shimmer-basic
```

## Feuille de style

Gardez le mouvement sous `prefers-reduced-motion: no-preference` :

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
```

## Props

```props text-shimmer
```
