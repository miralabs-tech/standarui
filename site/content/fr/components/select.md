---
title: Select
description: Une liste ouverte depuis un bouton, pour une ou plusieurs valeurs, avec saisie prédictive et valeur de formulaire native
---

`Select` rend un déclencheur affichant le libellé choisi et une liste d'options, et garde un `<select>` natif masqué pour que la valeur participe aux formulaires. Les options sont de simples données : une `value` et un `label`.

```demo select-basic
```

## Plusieurs valeurs

Avec `multiple`, la valeur est un tableau de chaînes, chaque ligne choisie porte une coche, et choisir à nouveau une ligne cochée la retire.

```tsx
<Select
  multiple
  label="Fruit"
  placeholder="Choisir des fruits"
  cancelLabel="Terminé"
  options={[
    { value: "apple", label: "Apple" },
    { value: "banana", label: "Banana" },
  ]}
  defaultValue={["apple"]}
  onValueChange={({ value }) => console.log(value)}
/>
```

- La liste reste ouverte après un choix ; `closeOnSelect` à `true` la ferme. Tab et Alt+Flèche haut ferment sans changer la valeur.
- Le déclencheur affiche les libellés choisis séparés par « , », dans l'ordre de la valeur. Pour afficher autre chose, passez des enfants au texte de la valeur : `` parts={{ valueText: { children: `${value.length} choisis` } }} `` avec une `value` contrôlée, ou `<SelectValueText>` avec des enfants en composant les parties.
- En présentation en feuille, le bouton d'annulation ne fait que fermer, puisque chaque choix est déjà appliqué : libellez-le « Terminé ».
- Avec `name`, le formulaire soumet toutes les valeurs choisies.

## Props

```props select
```
