---
title: Number Ticker
description: A number whose digits roll when it changes
---

The text comes from `Intl.NumberFormat`, so `locale` and `formatOptions` decide what is written. A digit keeps its place from the decimal point. Screen readers get one hidden text holding the final value; with `announce` it is a polite live region, read once the value has rested 500 ms. The first render, and a change of locale or format, do not roll.

```demo number-ticker-basic
```

## Props

```props number-ticker
```
