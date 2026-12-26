---
title: Listbox
description: API du composant Listbox : props, anatomie et variables CSS.
---

Référence du composant `Listbox` : ses props, ses parties et les variables CSS qu'il expose.

`Listbox` marque la ligne sélectionnée d'une pastille qui glisse d'un choix au suivant. Elle est rendue par défaut, dans une liste verticale à sélection unique ; avec `indicator={false}`, vous la retirez.

```demo listbox-basic
```

Rendue sur le serveur sans sélection, chaque ligne porte `tabindex="-1"` jusqu'à l'hydratation de la page : Tab n'atteint pas la liste avant. Avec une `value` ou une `defaultValue`, la première valeur sélectionnée est l'arrêt de tabulation dès le serveur.

## Props

```props listbox
```
