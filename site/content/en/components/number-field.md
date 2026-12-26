---
title: Number Field
description: A field for a number, in your locale's format
---

Type a number freely: it is read and reformatted on blur or Enter, rounded to what `formatOptions` shows and kept between `min` and `max`. Arrows step by `step`, Page Up and Page Down by `largeStep`, and holding a button repeats. The form receives the plain number. With `style: "percent"`, set `step={0.01}` to step by one percent.

A button with no child draws its own icon, which carries `data-part="number-field:glyph"`; an icon you pass never does. To replace the default in a style sheet, hide that part and draw yours on a button matching `:has(> [data-part~="number-field:glyph"])`.

```demo number-field-basic
```

## Props

```props number-field
```
