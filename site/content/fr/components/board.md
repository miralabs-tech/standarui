---
title: Board
description: Des colonnes de cartes, où une carte passe d'une colonne à l'autre
---

Faites glisser une carte là où elle va, ou soulevez-la par sa poignée. L'ordre reste chez vous : `onMove` donne la clé `key` de la carte, son départ `from` et son arrivée `to` (colonne et index), et `before`, la carte devant laquelle elle se pose, ou `null` à la fin. Il est appelé une seule fois, au dépôt, et `to.index` compte sans la carte déplacée. Déplacez-y la carte dans vos propres données ; une carte que vous laissez en place revient. `announceMove` rédige les annonces.

Au clavier, depuis la poignée : Espace ou Entrée soulève et dépose, les flèches haut et bas déplacent dans la colonne, gauche et droite passent à la colonne voisine, Début et Fin vont aux extrémités de la colonne. Échap, Tab ou le fait de quitter la poignée remet la carte. À la manette, A soulève et dépose, la croix déplace, B remet la carte.

À la souris, vous faites glisser toute la carte, sauf depuis un contrôle placé dedans. Au doigt ou au stylet, vous ne faites glisser que la poignée : le reste de la carte fait défiler la page.

La carte soulevée porte `data-lifted`, la colonne visée `data-over`, et l'élément `board:slot` montre où la carte se poserait. Une carte glissée avec un pointeur le suit grâce à `--sui-board-x` et `--sui-board-y` ; `--sui-board-slot-height` est la hauteur de la carte.

Si vos colonnes portent un `transform` ou un `backdrop-filter`, une colonne suivante peut recouvrir la carte glissée, ce que vous évitez avec `[data-part~="board:column"]:has([data-lifted="pointer"]) { position: relative; z-index: 1 }`, tant que c'est `board:list` qui défile et non cette colonne.

Une poignée sans enfant dessine sa propre icône, qui porte `data-part="board:glyph"` ; une icône que vous passez ne le porte jamais. Pour remplacer le dessin par défaut dans une feuille de style, masquez cette partie et dessinez le vôtre sur un élément qui répond à `:has(> [data-part~="board:glyph"])`.

```demo board-basic
```

## Props

```props board
```
