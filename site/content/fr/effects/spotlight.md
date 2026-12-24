---
title: Spotlight
description: Une lumière qui suit le pointeur ou le focus clavier
---

`--sui-spotlight-x` et `--sui-spotlight-y` donnent la position du pointeur dans la boîte de l'élément. Quand le focus clavier est à l'intérieur, ils désignent le centre de l'élément focalisé : au clavier, vous obtenez le même effet.

```tsx
import { spotlight } from "@/standarui/core/effects/spotlight";

<nav ref={spotlight} />;
```

Quand vous réduisez les animations, l'état reste `idle`.

Ajoutez-le avec `standarui add spotlight`.

```demo spotlight-basic
```

## Feuille de style

L'effet n'écrit que des états et des canaux. Ces lignes le rendent visible :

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

## Référence

```props spotlight
```
