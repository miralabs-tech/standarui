---
title: Editable
description: Un texte qui devient un champ, puis redevient un texte
---

Un appui sur le texte ouvre le champ, contenu sélectionné. Entrée ou la sortie du champ valide, Échap annule, et le texte validé est débarrassé de ses espaces de début et de fin ; un texte vide ou inchangé ferme le champ sans appeler `onCommit`. Quand `onCommit` renvoie une promesse, le champ reste, en lecture seule, jusqu'à sa fin : un rejet le laisse ouvert avec ce que vous avez tapé. Avec `editOnPress={false}`, le texte n'est pas un bouton et vous ouvrez le champ avec `editing`, depuis un élément de menu par exemple.

```demo editable-basic
```

## Props

```props editable
```
