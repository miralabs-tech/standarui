---
title: Image Tunnel
description: Un tunnel tapissé d'images que le défilement de la page traverse, dessiné avec WebGL
---

Un tunnel tapissé d'images. Il reste à l'écran pendant que sa section défile, et le défilement le traverse. C'est un composant React, et une feuille de style. Il dessine avec WebGL, et n'apporte aucune bibliothèque.

```tsx
import { ImageTunnel } from "@/standarui/react/site/image-tunnel";

<ImageTunnel label="Projets">
  {projects.map((project) => (
    <a key={project.id} href={project.url}>
      <img src={project.image} alt="" />
      {project.title}
    </a>
  ))}
</ImageTunnel>;
```

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/image-tunnel.css";
```

Ajoutez-le avec `standarui add image-tunnel`.

```demo image-tunnel-basic
```

## Les images

Chaque enfant est une image : un `img`, avec un titre et un lien s'il en a. Le tunnel dessine le premier `img` de chaque enfant, en entier, quelle que soit sa forme. Elles sont accrochées au mur de gauche, au plafond, au mur de droite et au sol, à tour de rôle. Le titre de l'image que le défilement a atteinte est montré sous le tunnel.

Un clic sur une image suit son lien, comme n'importe quel lien : il peut s'ouvrir dans un nouvel onglet.

Une image qui vient d'un autre site a besoin de `crossorigin="anonymous"`, et d'un serveur qui l'autorise. Sinon le navigateur ne laisse pas le tunnel la lire : les images restent une liste, et la console nomme celle qui est en cause.

## Le traverser

Tout ce qui fait défiler la page traverse le tunnel : la molette, un doigt, les touches, le stick d'une manette. Le défilement est celui de la page, et rien ne bouge tout seul.

Un lien qui reçoit le focus du clavier amène son image. Les déplacements d'une manette vont d'une image à la suivante, et sortent du tunnel à ses deux extrémités.

Un ancêtre en `overflow: hidden` capture la section, et le tunnel ne reste plus à l'écran. Utilisez `overflow: clip`.

## La hauteur de la section

La section prend la hauteur de son défilement quand le code s'exécute, et ce qui la suit descend à ce moment-là.

## Lecteurs d'écran

Un lecteur d'écran reçoit une liste avec toutes les images, leur titre et leur lien. Celle que le défilement a atteinte est marquée comme courante.

## Réglage

`--sui-image-tunnel-height` est la hauteur du tunnel à l'écran. `--sui-image-tunnel-step` est la distance dont la page défile d'une image à la suivante. `--sui-image-tunnel-far` est le nombre d'images vues en avant, avant qu'elles ne s'effacent.

```css
.projects {
  --sui-image-tunnel-height: 80vh;
  --sui-image-tunnel-step: 300px;
  --sui-image-tunnel-far: 5;
}
```

## Ce que ça coûte

Il ne dessine que quand la page défile et que le tunnel est à l'écran. Chaque image est copiée sur la carte graphique à la taille où elle est montrée, pas à la taille de son fichier.

## Mouvement réduit, impression, sans WebGL et avant l'exécution du code

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur un ancêtre, à l'impression, dans un navigateur sans WebGL 2, et avant que le code ne s'exécute, les images sont une simple liste qui passe à la ligne, avec leurs titres et leurs liens. `--sui-image-tunnel-width` est la largeur d'une image dans cette liste, et `--sui-image-tunnel-gap` l'espace entre deux images. `data-motion="full"` rétablit le mouvement contre la préférence du système.

## Référence

```props image-tunnel
```
