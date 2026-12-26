---
title: Radio Group
description: API du composant Radio Group : props, anatomie et variables CSS.
---

Référence du composant `Radio Group` : ses props, ses parties et les variables CSS qu'il expose.

## Clavier

Les flèches sont celles du navigateur : entre deux boutons radio, le composant les laisse au groupe natif, avec ou sans provider. Deux conséquences sous WebKit :

- dans un groupe horizontal de droite à gauche, les flèches gauche et droite ne sont pas inversées ;
- les flèches ne bouclent pas d'un bout du groupe à l'autre.

Sous WebKit toujours, Tab saute le groupe entier quand son bouton coché est désactivé.

## Props

```props radio-group
```
