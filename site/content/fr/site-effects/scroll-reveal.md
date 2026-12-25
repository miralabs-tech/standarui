---
title: Scroll Reveal
description: Un élément apparaît et monte à sa place à mesure qu'il entre dans la vue
---

L'élément part transparent et un peu bas, puis suit le défilement jusqu'à sa place. Il n'y a pas de JavaScript : un attribut et une feuille de style.

```tsx
<section data-scroll-reveal>Apparaît au défilement.</section>
```

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```css
@import "@/standarui/styles/site/scroll-reveal.css";
```

Ajoutez-le avec `standarui add scroll-reveal`.

```demo scroll-reveal-basic
```

## Réglage

`--sui-scroll-reveal-distance` est la distance que l'élément remonte. Posez-la sur `:root` pour toute la page, ou sur un seul élément.

```css
:root {
  --sui-scroll-reveal-distance: 48px;
}

.hero {
  --sui-scroll-reveal-distance: 80px;
}
```

## Mouvement réduit et navigateurs anciens

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, et à l'impression, l'élément est dans son état final. `data-motion="full"` rétablit le mouvement contre la préférence du système. Un navigateur sans animations pilotées par le défilement montre lui aussi l'état final : rien ne reste caché. Un élément qui contient le focus est entièrement visible.

Un ancêtre en `overflow: hidden` capture la ligne de temps : l'élément ne suit plus le défilement de la page. Utilisez `overflow: clip`, qui ne la capture pas.

## Référence

```props scroll-reveal
```
