---
title: Liquid Reveal
description: Une seconde couche apparaît à travers un liquide qui suit le pointeur
---

Une couche posée sur un contenu apparaît à travers un liquide qui suit le pointeur : des gouttes qui se rejoignent, s'étirent quand le pointeur va vite et se rassemblent en un disque quand il s'arrête. Elle s'ouvre en entier pour le focus au clavier. C'est une fonction donnée à la `ref` de l'élément qui contient les deux, et une feuille de style.

```tsx
import { liquidReveal } from "@/standarui/core/site/liquid-reveal";

<div ref={liquidReveal}>
  <p>Le contenu</p>
  <div data-liquid-reveal>
    <p>La couche</p>
  </div>
</div>;
```

La couche est un enfant direct de l'élément qui porte l'effet, et elle le recouvre. Le contenu peut être n'importe quoi : du texte, des liens, des images.

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/liquid-reveal.css";
```

Ajoutez-le avec `standarui add liquid-reveal`, qui apporte l'effet `spotlight`. Un élément qui a déjà une ref prend `ref={composeRefs(mine, liquidReveal)}`, avec `composeRefs` de l'entrée racine React ; sur un composant rendu souvent, gardez la ref composée dans un `useMemo`, sinon l'effet est réinstallé à chaque rendu.

Donnez à la couche un fond opaque, sinon le contenu se voit à travers.

Prenez plutôt [circle-reveal](circle-reveal.md) quand un simple disque suffit : il n'exécute aucun code à chaque image.

```demo liquid-reveal-basic
```

## Focus au clavier

Un contrôle de la couche qui reçoit le focus au clavier ouvre la couche en entier. S'il n'y a aucun contrôle dedans, rendez l'élément focalisable, avec `tabIndex={0}` : la couche s'ouvre quand l'élément reçoit le focus.

## Ce que la couche recouvre

Ne mettez rien d'essentiel sous la couche : sur un écran tactile, en mouvement réduit et à l'impression, la couche est affichée en entier et le recouvre.

## Réglage

`--sui-liquid-reveal-size` est la taille du liquide au repos, de son centre à son bord. `--sui-liquid-reveal-lag` est le retard avec lequel la dernière goutte suit le pointeur ; à `0ms` elle le suit aussitôt. Posez-les sur `:root` pour toute la page, ou sur un seul élément.

```css
:root {
  --sui-liquid-reveal-size: 160px;
}

.hero {
  --sui-liquid-reveal-lag: 600ms;
}
```

## Avant que le code s'exécute

Avant que le code s'exécute, la couche est affichée en entier. `data-motion="reduced"` sur un ancêtre, ou la préférence du système, la laisse ainsi, et `data-motion="full"` rétablit le liquide contre la préférence du système.

## Référence

```props liquid-reveal
```
