---
title: Dialog
description: Une surface modale qui piège le focus, bloque le défilement et se nomme depuis son titre
---

`Dialog` place le déclencheur, le fond et la surface en un seul élément. Le titre est obligatoire car il constitue le nom accessible de la surface ; une description et une rangée d'actions sont facultatives.

```demo dialog-basic
```

La surface publie `--sui-transform-origin`, le centre de l'élément qui l'a ouverte, et `data-origin="trigger"` : vous pouvez ainsi la faire grandir depuis ce bouton.

## Props

```props dialog
```
