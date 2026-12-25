---
title: Wipe Reveal
description: Un élément se découvre d'un côté à l'autre à mesure qu'il entre dans la vue
---

L'élément part masqué et se découvre en suivant le défilement. Il n'y a pas de JavaScript : un attribut et une feuille de style.

```tsx
<figure data-wipe-reveal="right">Découvert de gauche à droite.</figure>
```

La valeur de l'attribut est le sens du mouvement : `down` (comme sans valeur), `up`, `left` ou `right`.

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/wipe-reveal.css";
```

Ajoutez-le avec `standarui add wipe-reveal`.

```demo wipe-reveal-basic
```

## Réglage

`--sui-wipe-reveal-end` est le point de sa traversée de la vue où l'élément est entièrement découvert. Il est plafonné à 60 % de la hauteur de la vue : un élément plus haut que l'écran ne reste pas masqué pendant qu'on le lit. Posez-la sur `:root` pour toute la page, ou sur un seul élément.

```css
:root {
  --sui-wipe-reveal-end: 30%;
}
```

Un élément proche de la fin de la page ne peut pas aller aussi loin : les derniers 20 % de la hauteur de la vue du défilement terminent l'effet, il finit donc découvert.

## Mouvement réduit et navigateurs anciens

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, et à l'impression, rien n'est rogné. `data-motion="full"` rétablit le mouvement contre la préférence du système. Un navigateur sans animations pilotées par le défilement montre lui aussi l'élément entier. Un élément qui contient le focus est entièrement découvert. Une fois découvert, il ne garde rien : son ombre et son anneau de focus ne sont pas coupés.

Un ancêtre en `overflow: hidden` capture la ligne de temps : l'élément ne suit plus le défilement de la page. Utilisez `overflow: clip`, qui ne la capture pas.

## Référence

```props wipe-reveal
```
