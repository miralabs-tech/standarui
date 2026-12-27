---
title: Board
description: Columns of cards, where a card moves from one column to another
---

Drag a card to where it goes, or lift it from its handle. The order is yours: `onMove` gives the card `key`, its `from` and `to` (column and index) and `before`, the card it lands in front of or `null` at the end. It is called once, on drop, and `to.index` counts without the moved card. Move the card in your own data there; a card you leave in place goes back. `announceMove` words the announcements.

With the keyboard, from the handle: Space or Enter lifts and drops, the up and down arrows move in the column, left and right go to the next column, Home and End go to the ends of the column. Escape, Tab or leaving the handle puts the card back. With a gamepad, A lifts and drops, the d-pad moves, B puts the card back.

A mouse drags the whole card, except from a control inside it. A finger or a pen drags the handle only, so the rest of the card scrolls the page.

The lifted card carries `data-lifted`, the target column `data-over`, and the `board:slot` element shows where the card would land. A card dragged by a pointer follows it through `--sui-board-x` and `--sui-board-y`; `--sui-board-slot-height` is the height of the card.

A handle with no child draws its own icon, which carries `data-part="board:glyph"`; an icon you pass never does. To replace the default in a style sheet, hide that part and draw yours on an element matching `:has(> [data-part~="board:glyph"])`.

```demo board-basic
```

## Props

```props board
```
