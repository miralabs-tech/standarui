---
title: Bar Chart
description: Des barres groupées qui se lisent au clavier ou à la manette
---

`BarChart` dessine un groupe par ligne de `data` et une barre par série. `category` et `series[].key` sont vérifiées par rapport au type de la ligne. Le graphique compte pour un seul arrêt de tabulation : gauche et droite vont au groupe suivant qui a une barre, haut et bas changent de série, Début et Fin vont au premier et au dernier groupe qui en a une, et la croix directionnelle suit les mêmes déplacements. Quand la série en cours manque dans un groupe, c'est la série la plus proche qui est lue. Le survol, le focus ou un appui affiche une infobulle, que vous fermez avec Échap. Le pointeur n'a pas besoin de viser une barre : n'importe où dans la colonne d'un groupe, il lit la barre la plus proche de ce groupe. Un doigt qui glisse sur le côté passe d'un groupe à l'autre, et un glissement vertical fait toujours défiler la page.

```demo bar-chart-basic
```

## Props

```props bar-chart
```
