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

Quand les animations sont réduites, par `data-motion` ou par la media query, le composant dit `still`. Le HTML du serveur ne peut pas le savoir : coupez donc aussi l'animation sous `prefers-reduced-motion: reduce` :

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
