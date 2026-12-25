---
title: Scroll Video
description: Une vidéo dont le temps suit le défilement
---

Une vidéo reste à l'écran pendant que sa section défile, et son temps suit le défilement. C'est une fonction donnée à la `ref` de la section, et une feuille de style.

```tsx
import { scrollVideo } from "@/standarui/core/site/scroll-video";

<section ref={scrollVideo} data-scroll-video>
  <div>
    <video src="/lamp.mp4" poster="/lamp.webp" muted playsInline preload="none" />
  </div>
</section>;
```

Écrivez vous-même `data-scroll-video` : la section a alors toute sa hauteur avant que le code s'exécute, et la page ne saute pas. Le premier enfant de la section reste à l'écran, et contient la vidéo.

Importez la feuille une fois. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/scroll-video.css";
```

Ajoutez-le avec `standarui add scroll-video`. Un élément qui a déjà une ref prend `ref={composeRefs(mine, scrollVideo)}`, avec `composeRefs` de l'entrée racine React ; sur un composant rendu souvent, gardez la ref composée dans un `useMemo`, sinon l'effet est réinstallé à chaque rendu.

```demo scroll-video-basic
```

## Préparer la vidéo

La vidéo demande au navigateur de sauter à chaque pas de défilement, il lui faut donc une image clé toutes les 10 images.

```sh
ffmpeg -i lamp.mov -an -c:v libx264 -crf 23 -g 10 -bf 0 -pix_fmt yuv420p -movflags +faststart lamp.mp4
```

Un fichier ordinaire saute 3 à 10 fois plus lentement : nous avons mesuré 22 à 32 ms par saut avec cette commande, contre 104 à 345 ms. Prenez du H.264 en MP4 : c'est le seul format que Chromium, Firefox et WebKit ont tous lu ici.

## Le serveur

Le serveur doit répondre aux requêtes partielles (range). La plupart des hébergeurs le font. Sinon Chromium ne montre que la première image.

## Chargement

Avec `preload="none"`, le fichier n'est chargé que lorsque la section est à un écran, et jamais en mouvement réduit. Safari peut le charger quand même.

## Réglage

`--sui-scroll-video-height` est la hauteur de la vidéo à l'écran. `--sui-scroll-video-length` est la distance dont la page défile pendant que la vidéo joue, en hauteurs de la vidéo. Posez-les sur `:root` pour toute la page, ou sur une seule section.

```css
:root {
  --sui-scroll-video-height: 80vh;
}

.hero {
  --sui-scroll-video-length: 5;
}
```

## À quoi il sert

La vidéo est un décor. N'en faites jamais le seul endroit d'une information : donnez un texte à la section.

## Mouvement réduit et impression

En mouvement réduit et à l'impression, la section prend une seule hauteur et montre l'affiche (poster). Donnez une affiche à la vidéo : le fichier n'est pas chargé, et rien ne s'affiche sans elle. `data-motion="reduced"` sur un ancêtre, ou la préférence du système, le fait, et `data-motion="full"` rétablit l'effet contre la préférence du système.

Un ancêtre avec `overflow: hidden` capture la section, et la vidéo ne reste plus à l'écran. Utilisez `overflow: clip`.

## Référence

```props scroll-video
```
