---
title: Tilt
description: L'élément penche avec la vitesse du glissement
---

Tant qu'un pointeur fait glisser l'élément, `--sui-tilt` suit la vitesse horizontale, puis revient à `0deg` quand le pointeur s'arrête ou lâche. L'effet écoute sans capturer : il partage donc un noeud avec `trackDragAxis`.

```tsx
import { tilt } from "@/standarui/core/effects/tilt";

<div ref={tilt} />;
```

Il ne bouge rien quand vous réduisez les animations. Sur écran tactile, réglez `touch-action` pour que la page ne prenne pas le geste.

Ajoutez-le avec `standarui add tilt`.

```demo tilt-basic
```

## Feuille de style

L'effet n'écrit que des états et des canaux. Ces lignes le rendent visible :

```css
[data-card] {
  rotate: var(--sui-tilt, 0deg);
  touch-action: pan-y;
}
```

## Référence

```props tilt
```
