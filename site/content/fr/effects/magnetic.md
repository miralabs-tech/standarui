---
title: Magnetic
description: L'élément suit la souris tant qu'elle le survole
---

Un effet est une fonction donnée à `ref`. Il fonctionne sur n'importe quel élément, s'installe sur le noeud et retire tout ce qu'il a écrit quand l'élément s'en va.

```tsx
import { createMagnetic, magnetic } from "@/standarui/core/effects/magnetic";

<Button ref={magnetic}>Send</Button>;
const soft = createMagnetic({ strength: 0.2 });
```

Créez une variante en dehors du rendu. Sur un élément qui a déjà une ref, écrivez `ref={composeRefs(mine, magnetic)}`, avec `composeRefs` importé de l'entrée racine React ; sur un composant qui se rend souvent, gardez la ref composée dans un `useMemo`, sinon l'effet est réinstallé à chaque rendu.

Seule une souris le déplace, jamais un doigt ni un stylet, et rien ne se passe sur un élément désactivé ou quand vous réduisez les animations.

Ajoutez-le avec `standarui add magnetic`.

```demo magnetic-basic
```

## Feuille de style

L'effet n'écrit que des états et des canaux. Ces lignes le rendent visible :

```css
[data-magnetic] {
  translate: var(--sui-magnetic-x, 0px) var(--sui-magnetic-y, 0px);
  transition: translate 200ms ease-out;
}
```

## Référence

```props magnetic
```
