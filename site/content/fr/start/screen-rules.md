---
title: Règles d'écran
description: Ce que la bibliothèque ne peut pas vérifier pour vous, car cela dépend de l'écran entier
sidebar:
  order: 7
---

Les tests de ce dépôt vérifient chaque composant seul : ses touches, ses rôles, son focus. Ils ne voient pas votre écran. Ces cinq règles sont à votre charge, parce qu'aucun composant ne sait ce qui se trouve à côté de lui.

## Une seule action principale par groupe

Dans un dialogue, un formulaire ou une barre d'outils, un bouton ressort et les autres s'effacent. Deux boutons accentués côte à côte laissent deviner lequel compte.

- `variant` sur [Button](../components/button.md) n'écrit qu'un attribut pour votre feuille de style : rien n'empêche deux boutons d'un groupe d'avoir la forme la plus forte.
- Ne comptez pas sur la couleur seule. Le libellé dit ce que fait le bouton : « Supprimer le fichier », pas « OK ».

## Une longue liste garde son ordre

On se souvient de la place d'une ligne. Une liste qui se réordonne entre deux visites est à relire depuis le début.

- Triez par une donnée que le lecteur connaît, comme le nom ou la date, et gardez ce tri tant qu'il ne le change pas. [Table](../components/table.md) ne trie jamais d'elle-même : elle signale la demande, et vous donnez l'ordre.
- Mettez les lignes récentes ou proposées dans un groupe à part, au-dessus de la liste, au lieu de les déplacer dedans.
- Ne coupez pas une liste à un nombre fixe de lignes. Au-delà d'un écran, ajoutez une recherche : la frappe parcourt déjà [Select](../components/select.md) et [Menu](../components/menu.md), et [Combobox](../components/combobox.md) filtre.

## Le choix reste visible

Ce qui a été choisi se lit sans rien ouvrir.

- Un contrôle fermé montre sa valeur, pas seulement son nom.
- Les filtres actifs sont écrits à côté des résultats qu'ils changent, chacun avec un moyen de le retirer.
- Quand un choix agit plus bas dans la page, répétez-le à cet endroit.

## Une tâche a une fin claire

Le lecteur sait que cela a marché, ou ce qu'il doit faire ensuite.

- Dites ce qui s'est passé, sur place : `action` et `doneText` sur [Button](../components/button.md) suivent la promesse que vous rendez, et [Steps](../components/steps.md) marque une étape `done` ou `failed`.
- Une erreur nomme la cause et propose une sortie : réessayer, changer la valeur ou revenir en arrière. Un [Toast](../components/toast.md) de type `error` reste jusqu'à ce qu'on le ferme : ne lui donnez pas de `duration`.
- Un écran vide dit pourquoi il est vide et par quoi commencer : [Empty State](../components/empty-state.md).

## Pas d'animation sur une action fréquente

Une animation agréable une fois devient une attente à la centième. Ce qu'on fait toute la journée, surtout au clavier, répond tout de suite.

- N'animez ni l'entrée ni la sortie d'une surface ouverte par un raccourci, comme [Command Palette](../components/command-palette.md) : c'est votre feuille de style qui les écrit, elle peut n'en écrire aucune.
- `selectionFlash={false}` sur Select ferme la liste sans le bref clignotement qui confirme un choix.
- `data-motion="none"` sur un élément n'arrête que ce que la bibliothèque pilote, comme ses défilements animés, ses effets et ses animations de repli. Les animations écrites dans votre feuille de style continuent, sauf si elle lit aussi cet attribut.
- Gardez le mouvement pour ce qui est rare, ou pour montrer d'où vient un élément.
