---
title: Flip Card
description: Une carte qui se retourne pour montrer son dos, avec son bouton
---

Une carte qui se retourne pour montrer son dos. C'est un composant React, et une feuille de style.

```tsx
import { FlipCard } from "@/standarui/react/site/flip-card";

<FlipCard flipLabel="Détails" front={<h3>Lampe de bureau</h3>} back={<p>Acier brossé.</p>} />;
```

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/flip-card.css";
```

Ajoutez-le avec `standarui add flip-card`. La commande apporte aussi `toggle`, dont le bouton est fait.

```demo flip-card-basic
```

## Le bouton

Le bouton retourne la carte, et `flipLabel` le nomme. Il reste enfoncé tant que le dos est montré. Il est placé hors des faces, et garde donc le focus quand la carte se retourne.

`defaultFlipped` démarre la carte sur son dos. Avec `flipped`, l'application possède la valeur, et `onFlippedChange` la prévient à chaque appui.

## Une icône

Les enfants de `parts.trigger` remplacent le libellé à l'écran. Le bouton garde `flipLabel` comme nom.

```tsx
<FlipCard
  flipLabel="Détails"
  front={front}
  back={back}
  parts={{ trigger: { children: <TurnIcon aria-hidden="true" /> } }}
/>
```

## La face cachée

La face qui n'est pas montrée est `inert` : un lecteur d'écran ne la lit pas, et elle ne reçoit ni le focus ni les clics.

## Réglage

`--sui-flip-card-duration` est la durée du retournement. `--sui-flip-card-perspective` est la distance de l'œil : une valeur plus petite donne un retournement plus profond. La carte a la hauteur de sa face la plus haute.

```css
.product {
  --sui-flip-card-duration: 900ms;
  --sui-flip-card-perspective: 600px;
}
```

## Donnez un fond aux deux faces

Les faces sont l'une sur l'autre. Donnez à chacune son propre fond, par `parts.front` et `parts.back` ou par leurs attributs `data-flip-card-front` et `data-flip-card-back`.

## Mouvement réduit et impression

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, la carte ne tourne pas : les deux faces se fondent l'une dans l'autre, sur place. À l'impression, la face montrée est imprimée à plat. `data-motion="full"` rétablit le mouvement contre la préférence du système.

## Référence

```props flip-card
```
