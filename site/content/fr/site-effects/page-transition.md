---
title: Page Transition
description: Le passage d'une page d'un site à la suivante est animé par le navigateur
---

Quand le visiteur suit un lien vers une autre page de votre site, le navigateur fond la page qu'il quitte dans la page où il arrive. Il n'y a ni JavaScript ni attribut : une feuille de style.

Importez la feuille sur les deux pages. Elle importe elle-même la base commune aux effets de site.

```ts
import "@/standarui/styles/site/page-transition.css";
```

L'importer sur les deux pages, de même origine, est tout ce qu'il y a à faire.

Le navigateur lit la feuille au premier affichage de la nouvelle page : servez-la avec une durée de cache, comme le sont d'ordinaire les fichiers à empreinte d'un build. Sinon la page change simplement.

Si vous ne pouvez pas régler le cache de votre hébergeur, écrivez aussi la règle dans le `<head>` de chaque page : le navigateur la lit avec la page, sans attendre la feuille. Gardez la feuille, qui porte la durée, le mouvement réduit et la barre de défilement.

```html
<style>
  @view-transition {
    navigation: auto;
    types: sui-page;
  }
</style>
```

Ajoutez-la avec `standarui add page-transition`.

Cette documentation l'importe : suivez un lien du menu pour la voir.

## Barre de défilement

La feuille garde en place la barre de défilement verticale de la page. WebKit, le moteur de Safari, peut planter quand elle apparaît pendant que la page change, comme sur une page remplie par JavaScript. Une règle de l'application en dehors de tout `@layer` peut l'annuler. Si votre application pose déjà `overflow` sur `html`, annulez cette règle sur `body`, sinon la page a deux barres de défilement.

## Transformer un élément

Un élément qui porte le même `view-transition-name` sur les deux pages se déplace et se redimensionne de sa place sur la première à sa place sur la seconde, comme une vignette qui devient une grande image.

```css
.photo-42-thumbnail {
  view-transition-name: photo-42;
}

.photo-42-full {
  view-transition-name: photo-42;
}
```

N'utilisez chaque nom qu'une fois par page.

Pour un changement à l'intérieur d'une page, voir [Morph View](../effects/morph-view.md).

## La couper pour une page

Ajoutez ceci à la page, en dehors de tout `@layer`. Une navigation depuis ou vers cette page change simplement de page. Si le `<head>` de la page porte déjà la règle `navigation: auto`, placez celle-ci après : la dernière l'emporte.

```css
@view-transition {
  navigation: none;
}
```

## Réglage

`--sui-page-transition-duration` est la durée du passage, 300 ms par défaut. Elle est lue sur l'élément `<html>` : posez-la sur `:root`.

```css
:root {
  --sui-page-transition-duration: 200ms;
}
```

## Mouvement réduit et navigateurs anciens

En mouvement réduit, demandé par le système ou par `data-motion="reduced"` sur l'élément `<html>`, la page change simplement. `data-motion="full"` sur ce même élément rétablit le mouvement contre la préférence du système. Un navigateur qui n'anime pas les navigations, comme Firefox avant la version 162, change simplement de page.

## Référence

```props page-transition
```
