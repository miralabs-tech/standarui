---
title: Cylinder Carousel
description: Des diapositives placées sur un cylindre qui tourne d'un cran à la fois
---

Des diapositives placées sur un cylindre qui tourne d'un cran à la fois. C'est un composant React, et une feuille de style.

```tsx
import { CylinderCarousel } from "@/standarui/react/site/cylinder-carousel";

<CylinderCarousel label="Produits" prevLabel="Précédent" nextLabel="Suivant">
  {products.map((product) => (
    <ProductCard key={product.id} product={product} />
  ))}
</CylinderCarousel>;
```

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/cylinder-carousel.css";
```

Ajoutez-le avec `standarui add cylinder-carousel`. La commande apporte aussi `button`, dont les deux boutons sont faits.

```demo cylinder-carousel-basic
```

## Le faire tourner

Chaque enfant est une diapositive. Les deux boutons font tourner le cylindre d'une diapositive, et la dernière est suivie de la première sans retour en arrière. `prevLabel` et `nextLabel` les nomment, et `label` nomme le carrousel.

Les flèches gauche et droite le font aussi tourner, sauf dans un champ de texte, tout comme les déplacements gauche et droite d'une manette. Un clic sur une diapositive vue de côté l'amène devant et ne fait rien d'autre. Une diapositive qui reçoit le focus du clavier ou d'une manette vient devant.

Il ne tourne jamais tout seul.

## Usage contrôlé

`defaultIndex` choisit la diapositive montrée au départ, à partir de 0. Avec `index`, l'application possède la valeur, et `onIndexChange` lui dit quelle diapositive a été demandée. Un nouvel `index` est atteint par le chemin le plus court.

## Des icônes

Les enfants de `parts.prev` et `parts.next` remplacent les libellés à l'écran. Les boutons gardent `prevLabel` et `nextLabel` comme noms.

```tsx
<CylinderCarousel
  label="Produits"
  prevLabel="Précédent"
  nextLabel="Suivant"
  parts={{
    prev: { children: <PreviousIcon aria-hidden="true" /> },
    next: { children: <NextIcon aria-hidden="true" /> },
  }}
>
  {slides}
</CylinderCarousel>
```

## Lecteurs d'écran

Un lecteur d'écran reçoit une liste avec toutes les diapositives, y compris celles de derrière. Celle qui est devant est marquée comme courante.

## Réglage

`--sui-cylinder-carousel-width` est la largeur d'une diapositive, et `--sui-cylinder-carousel-gap` l'espace entre deux diapositives. `--sui-cylinder-carousel-duration` est la durée d'un cran. `--sui-cylinder-carousel-perspective` est la distance de l'œil : une valeur plus petite donne un cylindre plus profond.

Le carrousel prend la largeur qu'on lui donne et coupe ce qui dépasse : laissez-lui de la place pour les côtés.

```css
.products {
  --sui-cylinder-carousel-width: 280px;
  --sui-cylinder-carousel-duration: 900ms;
}
```

## Au moins cinq diapositives

Avec moins de cinq diapositives, les côtés restent vides.

## De droite à gauche

Dans une page de droite à gauche, la diapositive suivante est à gauche, et les flèches et la manette suivent.

## Mouvement réduit, impression et avant l'exécution du code

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, à l'impression, et avant que le code ne s'exécute, les diapositives sont une simple liste qui passe à la ligne, sans les deux boutons. `data-motion="full"` rétablit le mouvement contre la préférence du système.

## Référence

```props cylinder-carousel
```
