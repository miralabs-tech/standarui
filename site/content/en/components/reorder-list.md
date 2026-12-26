---
title: Reorder List
description: A list you reorder by dragging or with buttons
---

Drag an item by its handle, or use its move up and move down buttons. The order is yours: `onReorder` gives the next one, once, on drop. Escape cancels a drag. `announceMove` words the announcement after a move.

A handle or move button with no child draws its own icon, which carries `data-part="reorder-list:glyph"`; an icon you pass never does. To replace the default in a style sheet, hide that part and draw yours on an element matching `:has(> [data-part~="reorder-list:glyph"])`.

```demo reorder-list-basic
```

## Props

```props reorder-list
```
