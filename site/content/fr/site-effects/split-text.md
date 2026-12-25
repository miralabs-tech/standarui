---
title: Split Text
description: Un titre apparaît mot par mot à mesure qu'il entre dans la vue
---

Un titre est découpé en mots ou en caractères qui montent et apparaissent l'un après l'autre à mesure qu'il entre dans la vue. C'est un composant React, et une feuille de style.

```tsx
import { SplitText } from "@/standarui/react/site/split-text";

<SplitText render={<h2 />}>Chaque mot monte à sa place</SplitText>;
```

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/split-text.css";
```

Ajoutez-le avec `standarui add split-text`.

```demo split-text-basic
```

## Mots ou caractères

`by` vaut `"word"` par défaut : chaque mot bouge seul. Avec `by="character"`, c'est chaque caractère, et un mot n'est toujours pas coupé entre deux lignes. Un émoji ou une lettre accentuée reste entier. Le découpage par caractère sépare les lettres liées des écritures comme l'arabe.

Seuls les espaces, les tabulations et les retours à la ligne séparent les mots. Une espace insécable garde en un seul mot ce qui l'entoure.

## Réglage

`--sui-split-text-distance` est la hauteur dont chaque morceau monte en apparaissant. `--sui-split-text-end` est le moment de sa traversée de la vue où tout le texte est affiché. Posez-les sur `:root` pour toute la page, ou sur un seul titre.

```css
:root {
  --sui-split-text-distance: 24px;
}

.hero {
  --sui-split-text-end: 30%;
}
```

## Lecteurs d'écran

Un lecteur d'écran reçoit tout le texte, une seule fois. Les morceaux lui sont cachés.

## Titres courts

Gardez-le pour un titre court. Un titre déjà à l'écran à l'ouverture de la page s'affiche tout de suite.

## Mouvement réduit, impression et navigateurs anciens

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, tout le texte s'affiche d'un coup. `data-motion="full"` rétablit le mouvement contre la préférence du système. À l'impression, et dans un navigateur sans animations pilotées par le défilement, le texte est simplement là.

Un ancêtre en `overflow: hidden` capture la ligne de temps : le titre ne suit plus le défilement de la page. Utilisez `overflow: clip`, qui ne la capture pas.

## Référence

```props split-text
```
