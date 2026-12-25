---
title: Marquee
description: Une bande dont le contenu défile en boucle, avec un bouton de pause
---

Une bande dont le contenu défile en boucle. C'est un composant React, et une feuille de style.

```tsx
import { Marquee } from "@/standarui/react/site/marquee";

<Marquee pauseLabel="Pause">
  <a href="/actualites">Actualités</a>
  <a href="/guides">Guides</a>
</Marquee>;
```

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/marquee.css";
```

Ajoutez-le avec `standarui add marquee`. La commande apporte aussi `toggle`, dont le bouton de pause est fait.

```demo marquee-basic
```

## Le bouton de pause

La bande a un bouton de pause, que `pauseLabel` nomme. La règle WCAG 2.2.2 l'exige : un contenu qui se met à bouger seul pendant plus de cinq secondes doit pouvoir être mis en pause. Le bouton vient avant la bande, pour qu'au clavier on le rencontre en premier. Il reste enfoncé tant que la bande est en pause.

`defaultPaused` démarre la bande en pause. Avec `paused`, l'application possède la valeur, et `onPausedChange` la prévient à chaque appui.

## Survol et focus

La bande attend aussi sous la souris, et tant qu'un de ses éléments a le focus. Un lien qui reçoit le focus au clavier hors de la fenêtre est ramené en vue.

## Une icône

Les enfants de `parts.trigger` remplacent le libellé à l'écran. Le bouton garde `pauseLabel` comme nom.

```tsx
<Marquee pauseLabel="Pause" parts={{ trigger: { children: <PauseIcon aria-hidden="true" /> } }}>
  {items}
</Marquee>
```

## Réglage

`--sui-marquee-duration` est la durée d'un tour : un contenu plus long va plus vite. `--sui-marquee-gap` est l'espace entre deux éléments, et entre la fin et le début de la boucle.

```css
.partners {
  --sui-marquee-duration: 40s;
  --sui-marquee-gap: 48px;
}
```

## De droite à gauche

Sous `dir="rtl"`, la bande avance vers la droite.

## Pas d'id sur les éléments

Les éléments sont rendus deux fois, pour que la boucle n'ait pas de trou. La copie est cachée aux lecteurs d'écran et ne reçoit pas le focus. Un clic sur un élément fonctionne où qu'il soit dans la bande. Ne donnez pas d'`id` aux éléments.

## Mouvement réduit et impression

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, et à l'impression, rien ne bouge : les éléments passent à la ligne, rien n'est coupé, et le bouton n'est pas affiché. `data-motion="full"` rétablit le mouvement contre la préférence du système.

## Référence

```props marquee
```
