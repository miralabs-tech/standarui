---
title: Number Field
description: Un champ pour un nombre, au format de votre locale
---

Tapez un nombre librement : il est lu et reformaté à la sortie du champ ou avec Entrée, arrondi à ce que `formatOptions` affiche et gardé entre `min` et `max`. Les flèches avancent de `step`, Page précédente et Page suivante de `largeStep`, et un bouton maintenu répète. Le formulaire reçoit le nombre brut. Avec `style: "percent"`, mettez `step={0.01}` pour avancer d'un pour cent.

Un bouton sans enfant dessine sa propre icône, qui porte `data-part="number-field:glyph"` ; une icône que vous passez ne le porte jamais. Pour remplacer le dessin par défaut dans une feuille de style, masquez cette partie et dessinez le vôtre sur un bouton qui répond à `:has(> [data-part~="number-field:glyph"])`.

```demo number-field-basic
```

## Props

```props number-field
```
