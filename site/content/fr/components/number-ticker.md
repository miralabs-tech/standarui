---
title: Number Ticker
description: Un nombre dont les chiffres défilent quand il change
---

Le texte vient d'`Intl.NumberFormat` : `locale` et `formatOptions` décident de ce qui est écrit. Un chiffre garde sa place à partir de la virgule. Les lecteurs d'écran reçoivent un seul texte masqué portant la valeur finale ; avec `announce`, c'est une région live polie, lue une fois la valeur stable depuis 500 ms. Le premier rendu, et un changement de locale ou de format, ne défilent pas.

```demo number-ticker-basic
```

## Props

```props number-ticker
```
