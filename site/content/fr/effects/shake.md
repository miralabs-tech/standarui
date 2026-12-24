---
title: Shake
description: Une courte secousse quand un champ devient invalide
---

Quand `aria-invalid="true"` ou `data-invalid` apparaît sur l'élément ou à l'intérieur, `data-shake` est posé le temps d'un passage, puis retiré à `animationend`, ou au bout d'une seconde. Rien ne se passe au premier montage. `playShake(node)` le lance à la main.

```tsx
import { playShake, shake } from "@/standarui/core/effects/shake";

<form ref={shake} />;
```

La secousse ne remplace jamais le message : vous devez toujours écrire l'erreur et la relier au champ avec `aria-describedby`.

Ajoutez-le avec `standarui add shake`.

```demo shake-basic
```

## Feuille de style

L'effet n'écrit que des états et des canaux. Ces lignes le rendent visible :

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

## Référence

```props shake
```
