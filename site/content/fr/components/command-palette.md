---
title: Command Palette
description: Des commandes cherchées pendant la saisie, dans un dialogue
---

La saisie filtre les commandes : chaque mot est cherché dans le libellé et les `keywords`, sans tenir compte de la casse ni des accents. Entrée ferme la palette, puis appelle `onSelect`. Une commande qui a un `secondaryLabel` possède une seconde action, lancée par Alt+Entrée, Alt+clic ou un bouton de la manette, et reçue par `onSecondarySelect` : nommez-la dans le `footer` ou dans `renderOption`, car un écran tactile n'a pas de geste pour elle.

Les résultats d'une recherche lente s'ajoutent à `options` quand ils arrivent : activez `busy` pendant l'attente, placez-les après les commandes déjà là, et donnez-leur la requête comme mot-clé pour qu'ils partent quand elle change. Si tous les résultats viennent de votre propre recherche, passez `filter={null}` : rien n'est mis en surbrillance avant la fin de `busy`, donc Entrée ne lance jamais un résultat de la requête précédente.

La palette s'ouvre par son `trigger` ou par `open`. Elle ne pose aucun raccourci clavier.

```demo command-palette-basic
```

## Props

```props command-palette
```
