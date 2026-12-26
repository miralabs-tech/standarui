---
title: Table
description: Un tableau triable, plat ou avec des lignes que vous dépliez
---

Vous donnez les lignes dans `items`, dans l'ordre où elles s'affichent, et une fonction `cell` par colonne. Le tableau ne trie jamais : un appui sur un en-tête `sortable` dessine la flèche, annonce le tri et appelle `onSortChange`, et c'est vous qui rangez `items` dans cet ordre. Vous restez libre de garder les dossiers en tête ou de trier sur un serveur. `sortFirst` fixe le sens du premier appui, et `sortClearable` permet à un troisième appui de retirer le tri.

Une ligne qui a des `children` se déplie par son bouton ou par les flèches droite et gauche. Haut, Bas, Origine, Fin, les touches de page et la frappe passent d'une ligne à l'autre. La flèche droite entre aussi dans les boutons d'une ligne, et seule la ligne courante a ses boutons dans l'ordre de tabulation.

`selectionMode` ajoute une sélection, avec les plages à Maj et les bascules à Ctrl en `"multiple"`, et `selectAllLabel` ajoute des cases à cocher. Un clic sélectionne alors la ligne, et un double-clic ou Entrée appelle `onAction`. Avec `selectOnClick={false}`, un clic simple appelle `onAction`, et la sélection passe par les cases, la touche Espace ou un clic avec Ctrl ou Maj.

Au doigt, deux touchers font le double-clic : donnez aux lignes `touch-action: manipulation` dans votre feuille de style, sinon un double toucher zoome la page, et `selectOnClick={false}` ouvre une ligne d'un seul toucher.

```demo table-basic
```

## Les longs tableaux

`estimateRowSize` ne rend que les lignes visibles, et les touches, la frappe et la sélection les atteignent toutes quand même. Le tableau défile dans sa racine : donnez-lui une hauteur. Votre feuille de style place les lignes, et la ligne d'en-tête et les lignes partagent le même modèle de colonnes :

```css
[data-part~="table:grid"],
[data-part~="table:header"] {
  display: block;
}

[data-part~="table:header-row"],
[data-part~="table:row"] {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
}

[data-part~="table:row"] {
  touch-action: manipulation;
}

[data-sui-virtual] {
  display: block;
  position: relative;
  height: var(--sui-virtual-size);
}

[data-sui-virtual-item][style*="--sui-virtual-start"] {
  position: absolute;
  inset-inline: 0;
  top: 0;
  transform: translateY(var(--sui-virtual-start));
}
```

Un rendu serveur n'a pas encore les positions des lignes : le sélecteur ci-dessus les laisse dans le flux jusqu'à l'hydratation de la page.

Avec un en-tête collant, donnez aux lignes un `scroll-margin-top` égal à la hauteur de l'en-tête, pour que la ligne qui a le focus ne se cache jamais dessous.

```demo table-long
```

## Props

```props table
```
