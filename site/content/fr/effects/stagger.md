---
title: Stagger
description: Les enfants d'un conteneur arrivent l'un après l'autre
---

Au premier montage du conteneur, chaque enfant reçoit `--sui-stagger-index`, plafonné à `limit`, et le conteneur porte `data-stagger="in"` jusqu'à la fin de la dernière animation d'entrée. Les enfants ajoutés ensuite ne sont pas animés.

```tsx
import { createStagger, stagger } from "@/standarui/core/effects/stagger";

<ul ref={stagger} />;
const short = createStagger({ limit: 5 });
```

Avec un rendu serveur, la liste est visible avant que l'effet ne s'exécute. Visez les enfants numérotés, comme ci-dessous, pour qu'un enfant ajouté pendant l'entrée reste en place.

Ajoutez-le avec `standarui add stagger`.

```demo stagger-basic
```

## Feuille de style

L'effet n'écrit que des états et des canaux. Ces lignes le rendent visible :

```css
[data-stagger="in"] > [style*="--sui-stagger-index"] {
  animation: arrive 320ms ease-out both;
  animation-delay: calc(var(--sui-stagger-index) * 50ms);
}

@keyframes arrive {
  from {
    opacity: 0;
    translate: 0 8px;
  }
}
```

## Référence

```props stagger
```
