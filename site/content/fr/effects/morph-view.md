---
title: Morph View
description: Faire un changement de vue dans une transition de vue
---

`morphView(update)` n'est pas une ref : elle exécute `update` dans `document.startViewTransition` quand le navigateur la propose et que les animations sont permises, sinon elle l'exécute directement. La promesse se résout à la fin de la transition, un second appel saute celle en cours, et une erreur levée par `update` vous parvient.

React rend plus tard : entourez donc le changement d'état de `flushSync`.

```tsx
import { morphView } from "@/standarui/core/effects/morph-view";
import { flushSync } from "react-dom";

await morphView(() => flushSync(() => setItems(next)));
```

Ajoutez-le avec `standarui add morph-view`.

Pour le passage d'une page d'un site à la suivante, voir [Page Transition](../site-effects/page-transition.md).

```demo morph-view-basic
```

## Feuille de style

L'effet n'écrit que des états et des canaux. Ces lignes le rendent visible :

```css
li {
  view-transition-name: var(--name);
}
```

## Référence

```props morph-view
```
