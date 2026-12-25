---
title: Stacked Cards
description: Les cartes restent en place pendant que la suivante glisse par-dessus
---

Chaque carte reste près du haut de la vue pendant que la suivante glisse par-dessus, et la carte recouverte rétrécit un peu. C'est une fonction donnée à la `ref` de la liste, et une feuille de style.

```tsx
import { stackedCards } from "@/standarui/core/site/stacked-cards";

<ol ref={stackedCards}>
  <li>Première</li>
  <li>Deuxième</li>
  <li>Troisième</li>
</ol>;
```

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/stacked-cards.css";
```

Ajoutez-le avec `standarui add stacked-cards`. Un élément qui a déjà une ref prend `ref={composeRefs(mine, stackedCards)}`, avec `composeRefs` de l'entrée racine React ; sur un composant rendu souvent, gardez la ref composée dans un `useMemo`, sinon l'effet est réinstallé à chaque rendu.

Donnez aux cartes un fond opaque, sinon la carte recouverte se voit à travers.

```demo stacked-cards-basic
```

## Réglage

`--sui-stacked-cards-top` est la distance au haut de la vue à laquelle les cartes restent. `--sui-stacked-cards-scale` est la taille d'une carte recouverte, en part de sa propre taille. Posez-les sur `:root` pour toute la page, ou sur une seule liste.

```css
:root {
  --sui-stacked-cards-top: 64px;
}

.features {
  --sui-stacked-cards-scale: 0.8;
}
```

## Focus au clavier

Un contrôle qui reçoit le focus au clavier sur une carte recouverte est ramené dans la vue : la carte suivante ne le cache pas.

## Cartes hautes

Une carte plus haute que la vue défile jusqu'à sa fin avant de rester en place.

## Mouvement réduit, impression et navigateurs anciens

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, les cartes s'empilent toujours et aucune ne rétrécit. `data-motion="full"` rétablit le mouvement contre la préférence du système. À l'impression, les cartes ne restent pas en place et ne rétrécissent pas. Un navigateur sans animations pilotées par le défilement les empile sans les rétrécir. Avant que le code s'exécute, c'est une simple liste.

Un ancêtre en `overflow: hidden` capture les cartes et la ligne de temps : elles ne suivent plus le défilement de la page. Utilisez `overflow: clip`, qui ne les capture pas.

## Référence

```props stacked-cards
```
