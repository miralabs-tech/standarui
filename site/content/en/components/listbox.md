---
title: Listbox
description: API of the Listbox component: props, anatomy and CSS variables.
---

Reference for the `Listbox` component: its props, its parts and the CSS variables it exposes.

`Listbox` marks the selected row with a pill that glides from one choice to the next. It is rendered by default, in a vertical list with single selection; `indicator={false}` drops it.

```demo listbox-basic
```

Rendered on the server without a selection, every item has `tabindex="-1"` until the page is hydrated: Tab does not reach the list before then. With a `value` or a `defaultValue`, the first selected value is the tab stop from the server on.

## Props

```props listbox
```
