---
title: Particles
description: Des points qui dérivent lentement derrière un contenu, avec un bouton de pause
---

Des points qui dérivent lentement sur un canvas, derrière un contenu. C'est un composant React, et une feuille de style.

```tsx
import { Particles } from "@/standarui/react/site/particles";

<Particles pauseLabel="Pause">
  <h2>Des lampes pour chaque pièce</h2>
</Particles>;
```

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/particles.css";
```

Ajoutez-le avec `standarui add particles`. La commande apporte aussi `toggle`, dont le bouton de pause est fait.

```demo particles-basic
```

## Le bouton de pause

Les points ont un bouton de pause, que `pauseLabel` nomme. La règle WCAG 2.2.2 l'exige : un contenu qui se met à bouger seul pendant plus de cinq secondes doit pouvoir être mis en pause. Il reste enfoncé tant que les points sont en pause.

`defaultPaused` démarre les points en pause. Avec `paused`, l'application possède la valeur, et `onPausedChange` la prévient à chaque appui.

## Une icône

Les enfants de `parts.trigger` remplacent le libellé à l'écran. Le bouton garde `pauseLabel` comme nom.

```tsx
<Particles pauseLabel="Pause" parts={{ trigger: { children: <PauseIcon aria-hidden="true" /> } }}>
  {content}
</Particles>
```

## Où va le bouton

Le bouton est posé dans le flux, avant le contenu. L'application le place où elle veut.

```css
.hero [data-particles-trigger] {
  position: absolute;
  inset-block-end: 16px;
  inset-inline-end: 16px;
}
```

## Réglage

`--sui-particles-gap` est l'espace moyen entre deux points, d'au moins 8px : plus il est petit, plus il y a de points. `--sui-particles-size` est la largeur des plus grands points. `--sui-particles-speed` est la distance que les points les plus rapides parcourent en une seconde.

```css
.hero {
  --sui-particles-gap: 40px;
  --sui-particles-size: 6px;
  --sui-particles-speed: 10px;
}
```

Les points prennent la couleur du texte. Donnez une `color` au canvas pour qu'ils aient la leur.

```css
.hero [data-particles-canvas] {
  color: #7c5cff;
}
```

## Ce que ça coûte

Les points ne sont dessinés que tant qu'ils sont à l'écran et qu'ils bougent.

## Mouvement réduit et impression

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, et à l'impression, les points forment une image fixe, et le bouton n'est pas affiché. `data-motion="full"` rétablit le mouvement contre la préférence du système.

## Référence

```props particles
```
