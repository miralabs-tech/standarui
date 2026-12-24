---
title: Combobox
description: Un champ de texte qui filtre une liste pour choisir une valeur
---

La saisie filtre la liste : chaque mot est cherché dans le libellé et les `keywords`, sans tenir compte de la casse ni des accents. Entrée ou Tab choisit l'option en surbrillance. En quittant le champ, un libellé exact est gardé, sinon le texte de la dernière valeur revient, et un champ vidé donne `null`. Avec `allowCustomValue`, le texte tapé devient la valeur et rien n'est mis en surbrillance tout seul. Pour chercher vous-même, passez `filter={null}`, chargez `options` depuis `onQueryChange` et activez `busy` pendant l'attente.

```demo combobox-basic
```

## Props

```props combobox
```
