---
title: Button
description: Un bouton natif avec un état de chargement qui garde sa largeur et s'annonce
---

`Button` rend un `<button>` natif par défaut et déduit `nativeButton` de ce qui est réellement rendu, de sorte qu'un lien substitué garde la bonne sémantique. Tant que `loading` est actif, l'activation est refusée, un bouton `type="submit"` n'envoie pas son formulaire, le libellé garde sa largeur et `aria-busy` le signale.

```demo button-basic
```

Donnez à `action` une fonction qui renvoie une promesse : le bouton reste en attente jusqu'à sa résolution, puis passe à l'état `done` pendant `doneDuration` et annonce `doneText`. Un rejet le ramène au repos et atteint toujours `unhandledrejection`. L'indicateur n'apparaît qu'après `loadingDelay` et reste alors au moins `loadingMinDuration` ; le refus d'activation est immédiat et dure jusqu'à la disparition de l'indicateur : un second appui, ou Entrée dans un champ, n'envoie pas le formulaire deux fois. Avec `doneText`, placez les parties `label` et `done-label` dans la même cellule de grille et masquez-les avec `opacity` pour conserver le nom accessible.

```demo button-action
```

## Props

```props button
```
