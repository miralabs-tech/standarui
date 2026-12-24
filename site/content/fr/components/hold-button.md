---
title: Hold Button
description: Un bouton qui ne confirme qu'après un appui maintenu
---

`HoldButton` appelle `onConfirm` une seule fois, après que vous avez maintenu le pointeur, Entrée ou Espace pendant `duration`. Relâcher plus tôt, sortir du bouton, perdre le focus ou appuyer sur Échap annule. Un lecteur d'écran, la commande vocale ou une manette ne peuvent pas maintenir : la première activation arme le bouton et annonce `confirmAgainText`, une seconde dans le délai `armedDuration` confirme. La partie `gauge` est à remplir par une transition CSS, à partir de `--sui-hold-button-duration` et `--sui-hold-button-release`. Conservez son remplissage en mouvement réduit : elle informe.

```demo hold-button-basic
```

## Props

```props hold-button
```
