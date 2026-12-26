---
title: Image Sphere
description: Des images sur une sphère que l'on tourne à la main, au clavier ou à la manette, dessinée avec WebGL
---

Des images sur une sphère que l'on tourne à la main, au clavier ou à la manette. C'est un composant React, et une feuille de style. Il dessine avec WebGL, et n'apporte aucune bibliothèque.

```tsx
import { ImageSphere } from "@/standarui/react/site/image-sphere";

<ImageSphere label="Projets" prevLabel="Précédent" nextLabel="Suivant">
  {projects.map((project) => (
    <a key={project.id} href={project.url}>
      <img src={project.image} alt="" />
      {project.title}
    </a>
  ))}
</ImageSphere>;
```

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/image-sphere.css";
```

Ajoutez-le avec `standarui add image-sphere`. La commande apporte aussi `button`, dont les deux boutons sont faits.

```demo image-sphere-basic
```

## Les images

Chaque enfant est une image : un `img`, avec un titre et un lien s'il en a. La sphère dessine le premier `img` de chaque enfant, en entier, quelle que soit sa forme. Le titre de l'image qui est devant est montré sous la sphère.

Les premières images se placent autour du milieu de la sphère, et la première est devant. `defaultIndex` en choisit une autre, à partir de 0. Utilisez au moins onze images : avec moins, la sphère est presque vide.

Une image qui vient d'un autre site a besoin de `crossorigin="anonymous"`, et d'un serveur qui l'autorise. Sinon le navigateur ne laisse pas la sphère la lire : les images restent une liste, et la console nomme celle qui est en cause.

## La faire tourner

Un glissement fait tourner la sphère, et elle s'arrête sur l'image la plus proche. Un doigt la tourne sur le côté, et fait défiler la page quand il monte ou descend. La molette fait toujours défiler la page.

Un clic sur une image l'amène devant. Un clic sur celle qui est devant suit son lien, comme n'importe quel lien : il peut s'ouvrir dans un nouvel onglet.

Les quatre flèches vont d'une image à la suivante, sauf dans un champ de texte, tout comme les déplacements d'une manette. Au-dessus de l'image la plus haute et en dessous de la plus basse, la touche ou le déplacement est laissé à la page. Les deux boutons parcourent toutes les images dans l'ordre, et font le tour. `prevLabel` et `nextLabel` les nomment, et `label` nomme la sphère.

Un lien qui reçoit le focus du clavier vient devant.

Elle ne tourne jamais toute seule.

## Usage contrôlé

Avec `index`, l'application possède la valeur, et `onIndexChange` lui dit quelle image a été demandée. La sphère tourne vers un nouvel `index` par le chemin le plus court.

## Des icônes

Les enfants de `parts.prev` et `parts.next` remplacent les libellés à l'écran. Les boutons gardent `prevLabel` et `nextLabel` comme noms.

```tsx
<ImageSphere
  label="Projets"
  prevLabel="Précédent"
  nextLabel="Suivant"
  parts={{
    prev: { children: <PreviousIcon aria-hidden="true" /> },
    next: { children: <NextIcon aria-hidden="true" /> },
  }}
>
  {images}
</ImageSphere>
```

## Lecteurs d'écran

Un lecteur d'écran reçoit une liste avec toutes les images, leur titre et leur lien. Celle qui est devant est marquée comme courante.

## Réglage

`--sui-image-sphere-gap` est l'espace entre deux images. `--sui-image-sphere-duration` est la durée que met la sphère à amener une image devant. `--sui-image-sphere-back` est l'opacité des images de derrière, vues à travers les espaces : 0 les cache.

La sphère est aussi large que son conteneur, et aussi haute que large. Donnez à la racine la largeur que vous voulez.

```css
.projects {
  --sui-image-sphere-gap: 24px;
  --sui-image-sphere-back: 0;
  inline-size: 32rem;
  max-inline-size: 100%;
}
```

## Ce que ça coûte

Elle ne dessine que pendant qu'elle tourne. Chaque image est copiée sur la carte graphique à la taille où elle est montrée, pas à la taille de son fichier.

## Mouvement réduit, impression, sans WebGL et avant l'exécution du code

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, à l'impression, dans un navigateur sans WebGL 2, et avant que le code ne s'exécute, les images sont une simple liste qui passe à la ligne, avec leurs titres et leurs liens, sans les deux boutons. `--sui-image-sphere-width` est la largeur d'une image dans cette liste. `data-motion="full"` rétablit le mouvement contre la préférence du système.

## Référence

```props image-sphere
```
