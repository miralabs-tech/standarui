---
title: Scroll Morph
description: Un élément grandit jusqu'à sa forme complète à mesure qu'il entre dans la vue
---

L'élément part plus petit, les coins arrondis, et atteint sa taille et sa forme au milieu de la vue. Il n'y a pas de JavaScript : un attribut et une feuille de style.

```tsx
<figure data-scroll-morph>Grandit au défilement.</figure>
```

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/scroll-morph.css";
```

Ajoutez-le avec `standarui add scroll-morph`.

```demo scroll-morph-basic
```

## Réglage

`--sui-scroll-morph-scale` est la taille de départ, en part de la taille de l'élément. `--sui-scroll-morph-radius` est l'arrondi de départ de ses coins. Posez-les sur `:root` pour toute la page, ou sur un seul élément.

```css
:root {
  --sui-scroll-morph-scale: 0.9;
}

.hero {
  --sui-scroll-morph-radius: 64px;
}
```

Un élément proche de la fin de la page ne peut pas aller aussi loin : les derniers 20 % de la hauteur de la vue du défilement terminent l'effet, il finit donc dans sa forme complète.

## Mouvement réduit et navigateurs anciens

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, et à l'impression, l'élément n'est ni réduit ni rogné. `data-motion="full"` rétablit le mouvement contre la préférence du système. Un navigateur sans animations pilotées par le défilement montre l'élément tel qu'il est. Un élément qui contient le focus est dans sa forme complète. Une fois arrivé, il ne garde rien : son ombre, son anneau de focus et ses propres coins ne sont pas coupés.

Un ancêtre en `overflow: hidden` capture la ligne de temps : l'élément ne suit plus le défilement de la page. Utilisez `overflow: clip`, qui ne la capture pas.

## Référence

```props scroll-morph
```
