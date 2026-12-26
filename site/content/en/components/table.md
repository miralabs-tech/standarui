---
title: Table
description: A sortable table, flat or with rows you expand
---

You give the rows in `items`, in the order they are shown, and a `cell` function per column. The table never sorts: a press on a `sortable` header draws the arrow, announces the sort and calls `onSortChange`, and you put `items` in that order. You stay free to keep folders first or to sort on a server. `sortFirst` sets the direction of the first press, and `sortClearable` lets a third press remove the sort.

A row with `children` expands with its button or with the right and left arrows. Up, Down, Home, End, the page keys and typing move from row to row. The right arrow also enters the buttons of a row, and only the current row has its buttons in the tab order.

`selectionMode` adds a selection, with Shift ranges and Ctrl toggles in `"multiple"`, and `selectAllLabel` adds checkboxes. A click then selects the row, and a double click or Enter calls `onAction`. With `selectOnClick={false}`, a plain click calls `onAction`, and the selection goes through the checkboxes, Space, or a click with Ctrl or Shift.

Under a finger, two taps are the double click: give the rows `touch-action: manipulation` in your sheet, or a double tap zooms the page instead, while `selectOnClick={false}` opens a row with a single tap.

```demo table-basic
```

## Long tables

`estimateRowSize` renders only the rows in view, while the keys, the typing and the selection still reach all of them. The table scrolls inside its root: give it a height. Your stylesheet places the rows, and the header row and the rows share the same column template:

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

A server render has no row positions yet: the selector above keeps the rows in the flow until the page is hydrated.

With a sticky header, set `scroll-margin-top` on the rows to the height of the header, so that the focused row never hides under it.

```demo table-long
```

## Props

```props table
```
