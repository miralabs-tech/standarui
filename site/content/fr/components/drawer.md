---
title: Drawer
description: API du composant Drawer : props, anatomie et variables CSS.
---

Référence du composant `Drawer` : ses props, ses parties et les variables CSS qu'il expose.

Lorsque vous tirez un tiroir au-delà de son cran le plus haut, ou sous le plus bas quand il n'est pas `dismissible`, il suit le doigt avec une résistance croissante ; en mouvement réduit, il s'arrête à la borne.

```demo drawer-basic
```

## Votre feuille de style

La bibliothèque donne les crans et le décalage du doigt ; votre feuille place le contenu. Pour un tiroir en bas :

```css
@property --sui-drag-offset {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}

[data-part~="drawer:content"][data-edge="bottom"] {
  height: calc(var(--sui-drawer-detent-max) * 80dvh);
  translate: 0
    calc((var(--sui-drawer-detent-max) - var(--sui-drawer-detent)) * 80dvh + var(--sui-drag-offset));
  transition: translate 200ms ease;
  touch-action: none;
}

[data-part~="drawer:content"][data-dragging],
[data-part~="drawer:content"][data-settling] {
  transition: none;
}
```

- Donnez au contenu la hauteur de son plus grand cran, et descendez-le de la différence avec le cran courant. Les distances de glissement sont calculées à partir de cette hauteur.
- Au relâchement, la bibliothèque anime `--sui-drag-offset` pour le ramener à zéro. Enregistrez la propriété avec `@property`, pour qu'elle puisse être interpolée, et coupez votre propre transition tant que le contenu porte `data-settling`.
- Posez `touch-action: none` sur le contenu pour le faire glisser au doigt depuis celui-ci. Sans cela, le navigateur commence à faire défiler avant que la bibliothèque puisse retenir le geste.

Le retour lit ses durées dans `--sui-spring-smooth-duration`, `--sui-duration-300` et `--sui-duration-200`, selon la vitesse du relâchement, et ses courbes dans `--sui-spring-smooth` et `--sui-ease-in`, sur le contenu. Sans elles, il dure 520, 300 ou 180 ms. Il ne consulte pas `prefers-reduced-motion` : raccourcissez ces durées dans votre feuille, ou mettez-les à `0ms` pour supprimer l'animation. Pour la résistance au-delà d'une borne, un attribut `data-motion` (`full`, `reduced` ou `none`) sur le contenu ou un ancêtre l'emporte sur le réglage du système.

## Props

```props drawer
```
