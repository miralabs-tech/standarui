---
title: Clip Reveal
description: Un élément s'ouvre en cercle depuis le point qui l'a demandé
---

Au montage de l'élément, l'effet écrit le point d'ouverture et la distance jusqu'au coin le plus éloigné : le dernier appui du pointeur s'il date de moins d'une seconde, sinon l'élément focalisé, sinon le centre. `data-reveal="in"` reste jusqu'à la fin de l'animation.

```tsx
import { clipReveal } from "@/standarui/core/effects/clip-reveal";

{open ? <div ref={clipReveal} /> : null}
```

L'import du module ajoute un écouteur `pointerdown` passif sur le document, car l'appui précède la naissance de l'élément.

Ajoutez-le avec `standarui add clip-reveal`.

```demo clip-reveal-basic
```

## Feuille de style

L'effet n'écrit que des états et des canaux. Ces lignes le rendent visible :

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

## Référence

```props clip-reveal
```
