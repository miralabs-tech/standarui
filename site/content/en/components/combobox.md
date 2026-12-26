---
title: Combobox
description: A text field that filters a list to pick one value
---

Typing filters the list: every word is searched in the label and the `keywords`, whatever the case and the accents. Enter or Tab chooses the highlighted option, and leaving the field keeps an exact label or puts the last value's text back, while an emptied field gives `null`. With `allowCustomValue`, the typed text becomes the value and nothing is highlighted on its own. To search yourself, pass `filter={null}`, load `options` from `onQueryChange` and set `busy` while you wait.

A trigger with no child draws its own chevron, which carries `data-part="combobox:glyph"`; an icon you pass never does. To replace the default in a style sheet, hide that part and draw yours on a trigger matching `:has(> [data-part~="combobox:glyph"])`.

```demo combobox-basic
```

## Props

```props combobox
```
