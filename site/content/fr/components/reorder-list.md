---
title: Reorder List
description: Une liste que vous réordonnez en faisant glisser ou avec des boutons
---

Faites glisser un élément par sa poignée, ou utilisez ses boutons monter et descendre. L'ordre reste chez vous : `onReorder` donne le suivant, une seule fois, au dépôt. Échap annule un glissement. `announceMove` rédige l'annonce après un déplacement.

Une poignée ou un bouton de déplacement sans enfant dessine sa propre icône, qui porte `data-part="reorder-list:glyph"` ; une icône que vous passez ne le porte jamais. Pour remplacer le dessin par défaut dans une feuille de style, masquez cette partie et dessinez le vôtre sur un élément qui répond à `:has(> [data-part~="reorder-list:glyph"])`.

```demo reorder-list-basic
```

## Props

```props reorder-list
```
