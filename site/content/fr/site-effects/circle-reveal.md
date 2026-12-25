---
title: Circle Reveal
description: Une seconde couche apparaît dans un cercle qui suit le pointeur
---

Une couche posée sur un contenu apparaît dans un cercle qui suit le pointeur, et s'ouvre en entier pour le focus au clavier. C'est une fonction donnée à la `ref` de l'élément qui contient les deux, et une feuille de style.

```tsx
import { circleReveal } from "@/standarui/core/site/circle-reveal";

<div ref={circleReveal}>
  <p>Le contenu</p>
  <div data-circle-reveal>
    <p>La couche</p>
  </div>
</div>;
```

La couche est un enfant direct de l'élément qui porte l'effet, et elle le recouvre.

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/circle-reveal.css";
```

Ajoutez-le avec `standarui add circle-reveal`, qui apporte l'effet `spotlight`. Un élément qui a déjà une ref prend `ref={composeRefs(mine, circleReveal)}`, avec `composeRefs` de l'entrée racine React ; sur un composant rendu souvent, gardez la ref composée dans un `useMemo`, sinon l'effet est réinstallé à chaque rendu.

Donnez à la couche un fond opaque, sinon le contenu se voit à travers.

```demo circle-reveal-basic
```

## Focus au clavier

Un contrôle de la couche qui reçoit le focus au clavier ouvre la couche en entier. S'il n'y a aucun contrôle dedans, rendez l'élément focalisable, avec `tabIndex={0}` : la couche s'ouvre quand l'élément reçoit le focus.

## Ce que la couche recouvre

Ne mettez rien d'essentiel sous la couche : sur un écran tactile, en mouvement réduit et à l'impression, la couche est affichée en entier et le recouvre.

## Réglage

`--sui-circle-reveal-size` est la taille du cercle sous le pointeur, de son centre à son bord. `--sui-circle-reveal-duration` est le temps qu'il met à s'ouvrir et à se fermer. Posez-les sur `:root` pour toute la page, ou sur un seul élément.

```css
:root {
  --sui-circle-reveal-size: 160px;
}

.hero {
  --sui-circle-reveal-duration: 500ms;
}
```

## Avant que le code s'exécute

Avant que le code s'exécute, la couche est affichée en entier. `data-motion="reduced"` sur un ancêtre, ou la préférence du système, la laisse ainsi, et `data-motion="full"` rétablit le cercle contre la préférence du système.

## Référence

```props circle-reveal
```
