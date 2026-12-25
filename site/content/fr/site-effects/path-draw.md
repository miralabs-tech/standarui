---
title: Path Draw
description: Les traits d'un SVG se dessinent à mesure qu'il entre dans la vue
---

Les formes d'un SVG partent non dessinées, et leur trait suit le défilement jusqu'au dessin complet. Il n'y a pas de JavaScript : un attribut et une feuille de style.

```tsx
<svg data-path-draw role="img" aria-label="Une courbe qui monte" viewBox="0 0 100 40" fill="none" stroke="currentColor">
  <path pathLength="1" d="M0 35 L30 20 L60 28 L100 5" />
</svg>
```

Posez `data-path-draw` sur le `<svg>` et `pathLength="1"` sur chaque forme à dessiner. `pathLength="1"` fait compter la longueur entière d'une forme pour 1 : la feuille dessine ainsi n'importe quelle forme sans la mesurer. Une forme qui ne l'a pas est montrée telle quelle.

L'attribut ne donne pas de nom au SVG. Donnez-lui-en un avec `role="img"` et `aria-label`, ou masquez-le avec `aria-hidden="true"` quand il est décoratif.

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/path-draw.css";
```

Ajoutez-le avec `standarui add path-draw`.

```demo path-draw-basic
```

## Réglage

`--sui-path-draw-end` est le point de sa traversée de la vue où le dessin est complet. Il est plafonné à 60 % de la hauteur de la vue : un dessin plus haut que l'écran ne reste pas inachevé pendant qu'on le regarde. Posez-la sur `:root` pour toute la page, ou sur un seul SVG.

```css
:root {
  --sui-path-draw-end: 40%;
}
```

Un dessin proche de la fin de la page ne peut pas aller aussi loin : les derniers 20 % de la hauteur de la vue du défilement terminent l'effet, il finit donc complet.

## Mouvement réduit et navigateurs anciens

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, et à l'impression, le dessin est complet. `data-motion="full"` rétablit le mouvement contre la préférence du système. Un navigateur sans animations pilotées par le défilement montre lui aussi le dessin entier. Un SVG qui contient le focus est dessiné. Une fois dessinées, les formes ne gardent rien : leurs propres pointillés s'appliquent de nouveau.

Un ancêtre en `overflow: hidden` capture la ligne de temps : le dessin ne suit plus le défilement de la page. Utilisez `overflow: clip`, qui ne la capture pas.

## Référence

```props path-draw
```
