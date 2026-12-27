---
title: Limites
description: Ce que la copie du code implique pour les tests, git, nav, les styles et l'accessibilité
sidebar:
  order: 6
---

## Limites

- **Une copie modifiée sort de la couverture des tests de ce dépôt.** Les contrôles de parité, d'axe et de budget de taille tournent sur les sources du dépôt standarui, pas sur vos fichiers modifiés. `update` fusionne vos modifications, il ne les teste pas.
- **`diff` et `update` ont besoin de git**, pour la fusion (`git merge-file`) et le diff. Sans git dans le `PATH`, ils s'arrêtent avec une erreur.
- **`@standarx/nav` reste une dépendance npm.** Il porte un état par document (le suivi de modalité d'entrée et le contexte `NavProvider`) : une seconde copie le casserait.
- **Aucun style n'est fourni.** Vous écrivez le CSS qui lit les attributs `data-scope` et `data-part` et les propriétés `--sui-*`.
- **`--yes` est sans effet.** `init` ne pose jamais de question ; le drapeau est accepté pour que les scripts puissent le passer.

## Les flèches en mode app

Par défaut, `spatialPlugin()` ne déplace pas le focus sur une flèche du clavier. Avec `spatialPlugin({ mode: "app" })`, il le fait :

- une flèche porte le focus sur le voisin situé dans cette direction à l'écran, et quand le focus bouge, l'action propre du navigateur (défiler, faire bouger un contrôle natif) est annulée ;
- un composant qui répond lui-même à une flèche la garde. Un groupe de boutons radio la laisse au navigateur entre deux boutons, et laisse le focus sortir du groupe à une extrémité. S'il n'y a rien au-delà, la valeur ne change pas ;
- un slider et la poignée d'un splitter gardent les deux flèches de leur axe, même à une borne, et les deux autres portent le focus plus loin ;
- un segment de date garde haut et bas, qui changent sa valeur, et dans un champ en lecture seule elles portent le focus plus loin. Gauche et droite passent d'un segment à l'autre, et sortent du champ depuis le premier ou le dernier ;
- la zone de saturation et de luminosité du sélecteur de couleur garde une flèche tant qu'elle peut changer la couleur ; à la borne que vise cette flèche, elle porte le focus plus loin ;
- dans un champ de texte, les flèches restent au curseur. Avec `allowVerticalInText` sur le provider, haut et bas quittent aussi le champ.

Avec une croix directionnelle, on entre toujours dans `radio-group` et `toggle-group` sur l'élément le plus proche, et non sur celui qui est choisi, alors qu'on entre dans les autres composites là où Tab entre.

## Accessibilité

Les composants suivent les motifs de l'APG (WAI-ARIA Authoring Practices Guide), et les tests du dépôt font tourner axe dessus. L'anneau de focus et les attributs `data-snav-*` appartiennent à `@standarx/nav` et ne sont pas copiés : voir son [anneau de focus](https://github.com/StandarX-miralabs-tech/standarnav/blob/main/docs/en/focus-ring.md) (six propriétés `--snav-focus-ring-*`) et ses [attributs](https://github.com/StandarX-miralabs-tech/standarnav/blob/main/docs/en/attributes.md).
