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

## La liste fermée

La liste reste dans la page quand elle est fermée, pour que le déclencheur y lise le libellé choisi. C'est votre feuille de style qui la cache :

```css
[data-part~="select:backdrop"][data-state="closed"],
[data-part~="select:positioner"][data-state="closed"] {
  display: none;
}
```

Avec `keepMounted={false}`, la liste n'est dans la page que lorsqu'elle est ouverte, et la règle est inutile.

Sur un écran tactile, la liste s'ouvre en feuille, que votre feuille de style place : voir [Les feuilles sur un écran tactile](../start/theming.md#les-feuilles-sur-un-ecran-tactile).

## Props

```props select
```
